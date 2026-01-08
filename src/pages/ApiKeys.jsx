import React, { useState, useEffect } from 'react';
import { apiKeysAPI } from '../services/api';
import './ApiKeys.css';

export default function ApiKeys() {
  const [apiKeys, setApiKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    expires_in_days: '',
    permissions: [],
  });
  const [newKey, setNewKey] = useState(null);

  useEffect(() => {
    loadApiKeys();
  }, []);

  const loadApiKeys = async () => {
    try {
      const response = await apiKeysAPI.getAll();
      setApiKeys(response.data.api_keys || []);
    } catch (error) {
      console.error('Error loading API keys:', error);
      alert('Failed to load API keys: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const response = await apiKeysAPI.create(formData);
      setNewKey(response.data.api_key.key);
      alert('API key created! Make sure to copy it now - it will not be shown again.');
      setFormData({ name: '', expires_in_days: '', permissions: [] });
      loadApiKeys();
    } catch (error) {
      alert('Failed to create API key: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this API key?')) return;
    try {
      await apiKeysAPI.delete(id);
      alert('API key deleted successfully!');
      loadApiKeys();
    } catch (error) {
      alert('Failed to delete API key: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleRevoke = async (id) => {
    if (!confirm('Are you sure you want to revoke this API key?')) return;
    try {
      await apiKeysAPI.revoke(id);
      alert('API key revoked successfully!');
      loadApiKeys();
    } catch (error) {
      alert('Failed to revoke API key: ' + (error.response?.data?.error || error.message));
    }
  };

  if (loading) {
    return <div className="loading">Loading API keys...</div>;
  }

  return (
    <div className="apikeys-page">
      <div className="page-header">
        <h2>API Keys</h2>
        <button onClick={() => {
          setNewKey(null);
          setShowCreateModal(true);
        }} className="create-button">
          + Create API Key
        </button>
      </div>

      {newKey && (
        <div className="new-key-alert">
          <h4>⚠️ Important: Save this API key now!</h4>
          <div className="key-display">
            <code>{newKey}</code>
            <button onClick={() => {
              navigator.clipboard.writeText(newKey);
              alert('Copied to clipboard!');
            }}>Copy</button>
          </div>
          <p>This key will not be shown again. Store it securely.</p>
          <button onClick={() => setNewKey(null)}>Close</button>
        </div>
      )}

      <div className="apikeys-table">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Key Prefix</th>
              <th>Status</th>
              <th>Created</th>
              <th>Last Used</th>
              <th>Expires</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {apiKeys.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '40px' }}>
                  No API keys found. Create one to get started.
                </td>
              </tr>
            ) : (
              apiKeys.map((key) => (
                <tr key={key.id}>
                  <td>{key.name}</td>
                  <td>
                    <code>{key.key_prefix}...</code>
                  </td>
                  <td>
                    <span className={`status-badge status-${key.is_active ? 'active' : 'revoked'}`}>
                      {key.is_active ? 'Active' : 'Revoked'}
                    </span>
                  </td>
                  <td>{new Date(key.created_at).toLocaleDateString()}</td>
                  <td>{key.last_used_at ? new Date(key.last_used_at).toLocaleDateString() : 'Never'}</td>
                  <td>{key.expires_at ? new Date(key.expires_at).toLocaleDateString() : 'Never'}</td>
                  <td>
                    <div className="action-buttons">
                      {key.is_active && (
                        <button onClick={() => handleRevoke(key.id)} className="revoke-btn">
                          Revoke
                        </button>
                      )}
                      <button onClick={() => handleDelete(key.id)} className="delete-btn">
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Create API Key</h3>
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label>Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  placeholder="e.g., Production API Key"
                />
              </div>
              <div className="form-group">
                <label>Expires In (Days) - Leave empty for no expiration</label>
                <input
                  type="number"
                  value={formData.expires_in_days}
                  onChange={(e) => setFormData({ ...formData, expires_in_days: e.target.value })}
                  min="1"
                  placeholder="e.g., 90"
                />
              </div>
              <div className="modal-actions">
                <button type="button" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

