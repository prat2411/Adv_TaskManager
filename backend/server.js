require('dotenv').config();
const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this';
const ALLOWED_STATUS = new Set(['pending', 'in_progress', 'completed']);
const ALLOWED_SORT_FIELDS = new Set(['created_at', 'updated_at', 'title', 'status']);

const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_REQUESTS = 50;
const authAttempts = new Map();

// Middleware
app.use(cors());
app.use(express.json());

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const authRateLimit = (req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const now = Date.now();
  const current = authAttempts.get(ip);

  if (!current || now > current.resetAt) {
    authAttempts.set(ip, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    return next();
  }

  if (current.count >= AUTH_MAX_REQUESTS) {
    const retryAfterSeconds = Math.ceil((current.resetAt - now) / 1000);
    res.setHeader('Retry-After', String(retryAfterSeconds));
    return res.status(429).json({ message: 'Too many auth requests, please try again later' });
  }

  current.count += 1;
  authAttempts.set(ip, current);
  next();
};

// Database connection
const db = new sqlite3.Database('crud_app.db', (err) => {
  if (err) {
    console.error('❌ Database connection error:', err);
  } else {
    console.log('✅ Connected to SQLite database');
    initializeDatabase();
  }
});

// Enable foreign keys
db.run('PRAGMA foreign_keys = ON');

// Initialize database tables
const initializeDatabase = () => {
  db.serialize(() => {
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `, (err) => {
      if (err) console.error('Users table error:', err);
      else console.log('✅ Users table ready');
    });

    db.run(`
      CREATE TABLE IF NOT EXISTS items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `, (err) => {
      if (err) console.error('Items table error:', err);
      else console.log('✅ Items table ready');
    });

    db.run(`
      CREATE INDEX IF NOT EXISTS idx_items_user_id ON items(user_id)
    `, (err) => {
      if (err) console.error('Index error:', err);
    });
  });
};

// Middleware: Verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'No token provided' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Auth Routes

// Signup
app.post('/api/auth/signup', authRateLimit, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password required' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    db.run(
      'INSERT INTO users (email, password) VALUES (?, ?)',
      [email, hashedPassword],
      function(err) {
        if (err) {
          if (err.message.includes('UNIQUE')) {
            return res.status(409).json({ message: 'Email already exists' });
          }
          return res.status(500).json({ message: 'Server error' });
        }

        const token = jwt.sign({ id: this.lastID, email }, JWT_SECRET, {
          expiresIn: '24h'
        });

        res.status(201).json({ token, user: { id: this.lastID, email } });
      }
    );
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Login
app.post('/api/auth/login', authRateLimit, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password required' });
    }

    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
      if (err) {
        return res.status(500).json({ message: 'Server error' });
      }

      if (!user) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);

      if (!isPasswordValid) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, {
        expiresIn: '24h'
      });

      res.json({ token, user: { id: user.id, email: user.email } });
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// CRUD Routes

// GET all items for authenticated user
app.get('/api/items', authenticateToken, (req, res) => {
  const page = clamp(parseInt(req.query.page, 10) || 1, 1, 100000);
  const limit = clamp(parseInt(req.query.limit, 10) || 10, 1, 100);
  const offset = (page - 1) * limit;
  const status = req.query.status;
  const search = (req.query.search || '').trim();
  const sortBy = ALLOWED_SORT_FIELDS.has(req.query.sortBy) ? req.query.sortBy : 'created_at';
  const order = String(req.query.order || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  if (status && !ALLOWED_STATUS.has(status)) {
    return res.status(400).json({ message: 'Invalid status filter' });
  }

  let whereClause = 'WHERE user_id = ?';
  const whereParams = [req.user.id];

  if (status) {
    whereClause += ' AND status = ?';
    whereParams.push(status);
  }

  if (search) {
    whereClause += ' AND (title LIKE ? OR description LIKE ?)';
    const pattern = `%${search}%`;
    whereParams.push(pattern, pattern);
  }

  const countSql = `SELECT COUNT(*) AS total FROM items ${whereClause}`;

  db.get(countSql, whereParams, (countErr, countRow) => {
    if (countErr) {
      return res.status(500).json({ message: 'Server error' });
    }

    const total = countRow?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    const listSql = `
      SELECT * FROM items
      ${whereClause}
      ORDER BY ${sortBy} ${order}
      LIMIT ? OFFSET ?
    `;

    db.all(listSql, [...whereParams, limit, offset], (err, items) => {
      if (err) {
        return res.status(500).json({ message: 'Server error' });
      }

      res.json({
        items: items || [],
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1
        },
        filters: {
          status: status || 'all',
          search,
          sortBy,
          order: order.toLowerCase()
        }
      });
    });
  });
});

// CREATE item
app.post('/api/items', authenticateToken, (req, res) => {
  try {
    const { title, description, status } = req.body;
    const normalizedTitle = String(title || '').trim();
    const normalizedDescription = String(description || '').trim();
    const normalizedStatus = status ? String(status).trim() : 'pending';

    if (!normalizedTitle) {
      return res.status(400).json({ message: 'Title is required' });
    }

    if (normalizedTitle.length > 120) {
      return res.status(400).json({ message: 'Title must be at most 120 characters' });
    }

    if (!ALLOWED_STATUS.has(normalizedStatus)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    db.run(
      'INSERT INTO items (user_id, title, description, status) VALUES (?, ?, ?, ?)',
      [req.user.id, normalizedTitle, normalizedDescription, normalizedStatus],
      function(err) {
        if (err) {
          return res.status(500).json({ message: 'Server error' });
        }

        const item = {
          id: this.lastID,
          user_id: req.user.id,
          title: normalizedTitle,
          description: normalizedDescription,
          status: normalizedStatus
        };

        res.status(201).json(item);
      }
    );
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// UPDATE item
app.put('/api/items/:id', authenticateToken, (req, res) => {
  const { title, description, status } = req.body;

  if (title !== undefined) {
    const normalizedTitle = String(title).trim();
    if (!normalizedTitle) {
      return res.status(400).json({ message: 'Title cannot be empty' });
    }
    if (normalizedTitle.length > 120) {
      return res.status(400).json({ message: 'Title must be at most 120 characters' });
    }
  }

  if (status !== undefined && !ALLOWED_STATUS.has(String(status))) {
    return res.status(400).json({ message: 'Invalid status' });
  }

  db.get(
    'SELECT * FROM items WHERE id = ? AND user_id = ?',
    [req.params.id, req.user.id],
    (err, item) => {
      if (err) {
        return res.status(500).json({ message: 'Server error' });
      }

      if (!item) {
        return res.status(404).json({ message: 'Item not found' });
      }

      db.run(
        'UPDATE items SET title = ?, description = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [
          title !== undefined ? String(title).trim() : item.title,
          description !== undefined ? String(description).trim() : item.description,
          status !== undefined ? String(status).trim() : item.status,
          req.params.id
        ],
        (err) => {
          if (err) {
            return res.status(500).json({ message: 'Server error' });
          }

          db.get(
            'SELECT * FROM items WHERE id = ?',
            [req.params.id],
            (err, updated) => {
              if (err) {
                return res.status(500).json({ message: 'Server error' });
              }
              res.json(updated);
            }
          );
        }
      );
    }
  );
});

// DELETE item
app.delete('/api/items/:id', authenticateToken, (req, res) => {
  db.run(
    'DELETE FROM items WHERE id = ? AND user_id = ?',
    [req.params.id, req.user.id],
    function(err) {
      if (err) {
        return res.status(500).json({ message: 'Server error' });
      }

      if (this.changes === 0) {
        return res.status(404).json({ message: 'Item not found' });
      }

      res.json({ message: 'Item deleted successfully' });
    }
  );
});

// GET item status stats for authenticated user
app.get('/api/items/stats', authenticateToken, (req, res) => {
  db.all(
    `
      SELECT status, COUNT(*) AS total
      FROM items
      WHERE user_id = ?
      GROUP BY status
    `,
    [req.user.id],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ message: 'Server error' });
      }

      const base = { pending: 0, in_progress: 0, completed: 0 };
      for (const row of rows || []) {
        if (ALLOWED_STATUS.has(row.status)) {
          base[row.status] = row.total;
        }
      }

      res.json({
        byStatus: base,
        total: base.pending + base.in_progress + base.completed
      });
    }
  );
});

// GET single item
app.get('/api/items/:id', authenticateToken, (req, res) => {
  db.get(
    'SELECT * FROM items WHERE id = ? AND user_id = ?',
    [req.params.id, req.user.id],
    (err, item) => {
      if (err) {
        return res.status(500).json({ message: 'Server error' });
      }
      if (!item) {
        return res.status(404).json({ message: 'Item not found' });
      }
      res.json(item);
    }
  );
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 API endpoints available at http://localhost:${PORT}/api`);
  console.log(`💾 Database: SQLite (crud_app.db)`);
});

module.exports = app;
