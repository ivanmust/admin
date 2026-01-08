import React, { useState, useEffect } from 'react';
import { rolesAPI } from '../services/api';
import './Roles.css';

export default function Roles() {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [formData, setFormData] = useState({ name: '', description: '', permission_ids: [] });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [rolesResponse, permissionsResponse] = await Promise.all([
        rolesAPI.getAllRoles(),
        rolesAPI.getAllPermissions(),
      ]);
      setRoles(rolesResponse.data.roles || []);
      setPermissions(permissionsResponse.data.permissions || []);
    } catch (error) {
      console.error('Error loading roles:', error);
      alert('Failed to load roles: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await rolesAPI.createRole(formData);
      alert('Role created successfully!');
      setShowCreateModal(false);
      setFormData({ name: '', description: '', permission_ids: [] });
      loadData();
    } catch (error) {
      alert('Failed to create role: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleEdit = (role) => {
    setEditingRole(role);
    setFormData({
      name: role.name,
      description: role.description || '',
      permission_ids: role.permissions?.map(p => p.id) || [],
    });
    setShowCreateModal(true);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await rolesAPI.updateRole(editingRole.id, formData);
      alert('Role updated successfully!');
      setShowCreateModal(false);
      setEditingRole(null);
      setFormData({ name: '', description: '', permission_ids: [] });
      loadData();
    } catch (error) {
      alert('Failed to update role: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this role?')) return;
    try {
      await rolesAPI.deleteRole(id);
      alert('Role deleted successfully!');
      loadData();
    } catch (error) {
      alert('Failed to delete role: ' + (error.response?.data?.error || error.message));
    }
  };

  const togglePermission = (permId) => {
    setFormData(prev => ({
      ...prev,
      permission_ids: prev.permission_ids.includes(permId)
        ? prev.permission_ids.filter(id => id !== permId)
        : [...prev.permission_ids, permId]
    }));
  };

  if (loading) {
    return <div className="loading">Loading roles...</div>;
  }

  return (
    <div className="roles-page">
      <div className="page-header">
        <h2>Roles & Permissions</h2>
        <button onClick={() => {
          setEditingRole(null);
          setFormData({ name: '', description: '', permission_ids: [] });
          setShowCreateModal(true);
        }} className="create-button">
          + Create Role
        </button>
      </div>

      <div className="roles-grid">
        {roles.map((role) => (
          <div key={role.id} className="role-card">
            <div className="role-header">
              <h3>{role.name}</h3>
              {role.is_system_role && <span className="system-badge">System</span>}
            </div>
            <p className="role-description">{role.description || 'No description'}</p>
            <div className="role-stats">
              <span>{role.permission_count || 0} Permissions</span>
              <span>{role.user_count || 0} Users</span>
            </div>
            <div className="role-actions">
              <button onClick={() => handleEdit(role)} className="edit-button">Edit</button>
              {!role.is_system_role && (
                <button onClick={() => handleDelete(role.id)} className="delete-button">Delete</button>
              )}
            </div>
          </div>
        ))}
      </div>

      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>{editingRole ? 'Edit Role' : 'Create Role'}</h3>
            <form onSubmit={editingRole ? handleUpdate : handleCreate}>
              <div className="form-group">
                <label>Role Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  disabled={editingRole?.is_system_role}
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows="3"
                />
              </div>
              <div className="form-group">
                <label>Permissions</label>
                <div className="permissions-list">
                  {permissions.map((perm) => (
                    <label key={perm.id} className="permission-item">
                      <input
                        type="checkbox"
                        checked={formData.permission_ids.includes(perm.id)}
                        onChange={() => togglePermission(perm.id)}
                      />
                      <span>
                        <strong>{perm.name}</strong>
                        <small>{perm.description}</small>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit">{editingRole ? 'Update' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

