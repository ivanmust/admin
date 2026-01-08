import React, { useState, useEffect } from 'react';
import { settingsAPI } from '../services/api';
import './Settings.css';

export default function Settings() {
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingKey, setEditingKey] = useState(null);
  const [formData, setFormData] = useState({ value: '', type: 'string', category: '', description: '' });

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const response = await settingsAPI.getAll();
      setSettings(response.data.settings || []);
    } catch (error) {
      console.error('Error loading settings:', error);
      // If settings don't exist, initialize them
      if (error.response?.status === 404) {
        try {
          await settingsAPI.initialize();
          const response = await settingsAPI.getAll();
          setSettings(response.data.settings || []);
        } catch (initError) {
          console.error('Error initializing settings:', initError);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (setting) => {
    setEditingKey(setting.key);
    setFormData({
      value: setting.value || '',
      type: setting.type || 'string',
      category: setting.category || '',
      description: setting.description || '',
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await settingsAPI.update(editingKey, formData);
      alert('Setting updated successfully!');
      setEditingKey(null);
      setFormData({ value: '', type: 'string', category: '', description: '' });
      loadSettings();
    } catch (error) {
      alert('Failed to update setting: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleInitialize = async () => {
    if (!confirm('This will initialize default settings. Continue?')) return;
    try {
      await settingsAPI.initialize();
      alert('Default settings initialized!');
      loadSettings();
    } catch (error) {
      alert('Failed to initialize settings: ' + (error.response?.data?.error || error.message));
    }
  };

  const groupedSettings = settings.reduce((acc, setting) => {
    const category = setting.category || 'other';
    if (!acc[category]) acc[category] = [];
    acc[category].push(setting);
    return acc;
  }, {});

  if (loading) {
    return <div className="loading">Loading settings...</div>;
  }

  return (
    <div className="settings-page">
      <div className="page-header">
        <h2>System Settings</h2>
        <button onClick={handleInitialize} className="init-button">
          Initialize Defaults
        </button>
      </div>

      {Object.keys(groupedSettings).map((category) => (
        <div key={category} className="settings-category">
          <h3>{category.charAt(0).toUpperCase() + category.slice(1)} Settings</h3>
          <div className="settings-grid">
            {groupedSettings[category].map((setting) => (
              <div key={setting.id} className="setting-card">
                <div className="setting-header">
                  <h4>{setting.key}</h4>
                  {setting.is_encrypted && <span className="encrypted-badge">🔒 Encrypted</span>}
                </div>
                <p className="setting-description">{setting.description || 'No description'}</p>
                <div className="setting-value">
                  <strong>Current Value:</strong>
                  <span className="value-display">
                    {setting.is_encrypted ? '••••••••' : String(setting.value || 'Not set')}
                  </span>
                </div>
                <div className="setting-meta">
                  <span>Type: {setting.type}</span>
                  {setting.updated_at && (
                    <span>Updated: {new Date(setting.updated_at).toLocaleDateString()}</span>
                  )}
                </div>
                <button onClick={() => handleEdit(setting)} className="edit-button">
                  Edit
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}

      {editingKey && (
        <div className="modal-overlay" onClick={() => setEditingKey(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Edit Setting: {editingKey}</h3>
            <form onSubmit={handleSave}>
              <div className="form-group">
                <label>Value *</label>
                {formData.type === 'boolean' ? (
                  <select
                    value={formData.value}
                    onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                    required
                  >
                    <option value="true">True</option>
                    <option value="false">False</option>
                  </select>
                ) : formData.type === 'number' ? (
                  <input
                    type="number"
                    value={formData.value}
                    onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                    required
                  />
                ) : (
                  <textarea
                    value={formData.value}
                    onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                    rows="3"
                    required
                  />
                )}
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows="2"
                />
              </div>
              <div className="modal-actions">
                <button type="button" onClick={() => setEditingKey(null)}>Cancel</button>
                <button type="submit">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

