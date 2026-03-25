import React, { useState, useEffect } from 'react';
import { itemsAPI } from '../api';
import './Items.css';

const Items = ({ user, onLogout }) => {
  const [items, setItems] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchItems();
  }, []);

  const fetchItems = async () => {
    try {
      const { data } = await itemsAPI.getAll();
      setItems(data);
    } catch (err) {
      setError('Failed to fetch items');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (editingId) {
        await itemsAPI.update(editingId, { title, description });
        setEditingId(null);
      } else {
        await itemsAPI.create({ title, description });
      }
      setTitle('');
      setDescription('');
      fetchItems();
    } catch (err) {
      setError('Failed to save item');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setTitle(item.title);
    setDescription(item.description);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure?')) {
      try {
        await itemsAPI.delete(id);
        fetchItems();
      } catch (err) {
        setError('Failed to delete item');
      }
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    try {
      await itemsAPI.update(id, { status: newStatus });
      fetchItems();
    } catch (err) {
      setError('Failed to update status');
    }
  };

  return (
    <div className="items-container">
      <div className="header">
        <h1>My Items</h1>
        <div className="user-section">
          <span>{user.email}</span>
          <button onClick={onLogout} className="logout-btn">Logout</button>
        </div>
      </div>

      <div className="form-section">
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <textarea
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows="4"
          ></textarea>
          <button type="submit" disabled={loading}>
            {loading ? 'Processing...' : editingId ? 'Update' : 'Add Item'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setTitle('');
                setDescription('');
              }}
              className="cancel-btn"
            >
              Cancel
            </button>
          )}
        </form>
        {error && <p className="error">{error}</p>}
      </div>

      <div className="items-list">
        {items.length === 0 ? (
          <p className="no-items">No items yet. Create your first item!</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="item-card">
              <div className="item-header">
                <h3>{item.title}</h3>
                <select
                  value={item.status}
                  onChange={(e) => handleStatusChange(item.id, e.target.value)}
                  className={`status-select status-${item.status}`}
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <p>{item.description}</p>
              <div className="item-meta">
                <small>{new Date(item.created_at).toLocaleDateString()}</small>
              </div>
              <div className="item-actions">
                <button onClick={() => handleEdit(item)} className="edit-btn">Edit</button>
                <button onClick={() => handleDelete(item.id)} className="delete-btn">Delete</button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Items;
