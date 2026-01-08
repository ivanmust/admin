import React, { useState, useEffect } from 'react';
import { adminAPI, rolesAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import SearchBar from '../components/SearchBar';
import './Users.css';

export default function Users() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ role: '', status: '', search: '' });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    first_name: '',
    last_name: '',
    phone: '',
    role: 'Wallet Client',
    role_ids: [],
  });
  const [pagination, setPagination] = useState({});

  useEffect(() => {
    loadUsers();
    loadRoles();
  }, [filters]);

  const loadUsers = async () => {
    try {
      const params = { ...filters, page: 1, limit: 50 };
      Object.keys(params).forEach(key => {
        if (params[key] === '' || params[key] === null) delete params[key];
      });
      const response = await adminAPI.getAllUsers(params);
      setUsers(response.data?.users || []);
      setPagination(response.data?.pagination || {});
    } catch (error) {
      console.error('Error loading users:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadRoles = async () => {
    try {
      const response = await rolesAPI.getAllRoles();
      setRoles(response.data.roles || []);
    } catch (error) {
      console.error('Error loading roles:', error);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await adminAPI.createUser(formData);
      toast.success('User created successfully!');
      setShowCreateModal(false);
      setFormData({
        email: '',
        password: '',
        first_name: '',
        last_name: '',
        phone: '',
        role: 'Wallet Client',
        role_ids: [],
      });
      loadUsers();
    } catch (error) {
      toast.error('Failed to create user: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleEdit = (user) => {
    setEditingUser(user);
    setFormData({
      email: user.email,
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      phone: user.phone || '',
      role: user.role || 'Wallet Client',
      role_ids: user.roles?.map(r => r.id) || [],
    });
    setShowCreateModal(true);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await adminAPI.updateUser(editingUser.id, formData);
      toast.success('User updated successfully!');
      setShowCreateModal(false);
      setEditingUser(null);
      loadUsers();
    } catch (error) {
      toast.error('Failed to update user: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleSuspend = async (id) => {
    const reason = prompt('Enter suspension reason:');
    if (!reason) return;
    try {
      await adminAPI.suspendUser(id, { reason });
      alert('User suspended successfully!');
      loadUsers();
    } catch (error) {
      alert('Failed to suspend user: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleActivate = async (id) => {
    try {
      await adminAPI.activateUser(id);
      alert('User activated successfully!');
      loadUsers();
    } catch (error) {
      alert('Failed to activate user: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) return;
    try {
      await adminAPI.deleteUser(id);
      alert('User deleted successfully!');
      loadUsers();
    } catch (error) {
      alert('Failed to delete user: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleExport = () => {
    const csvData = [
      ['Name', 'Email', 'Phone', 'Role', 'Status', 'KYC Status', 'Registered'],
      ...users.map(user => [
        `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'N/A',
        user.email || '',
        user.phone || '',
        user.role || '',
        user.account_status || 'active',
        user.kyc_status || 'pending',
        new Date(user.created_at).toLocaleDateString(),
      ])
    ];

    const csv = csvData.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `users_export_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleResetPassword = async (id) => {
    const newPassword = prompt('Enter new password (min 8 characters):');
    if (!newPassword || newPassword.length < 8) {
      alert('Password must be at least 8 characters');
      return;
    }
    try {
      await adminAPI.resetPassword(id, { new_password: newPassword });
      alert('Password reset successfully!');
    } catch (error) {
      alert('Failed to reset password: ' + (error.response?.data?.error || error.message));
    }
  };

  if (loading && users.length === 0) {
    return (
      <div className="users-page">
        <LoadingSpinner size="large" className="center-spinner" />
      </div>
    );
  }

  return (
    <div className="users-page">
      <div className="page-header">
        <h2>User Management</h2>
        <div className="header-actions">
          <button onClick={handleExport} className="export-button" aria-label="Export users to CSV">
            📥 Export CSV
          </button>
          <button 
            onClick={() => {
              setEditingUser(null);
              setFormData({
                email: '',
                password: '',
                first_name: '',
                last_name: '',
                phone: '',
                role: 'Wallet Client',
                role_ids: [],
              });
              setShowCreateModal(true);
            }} 
            className="create-button"
            aria-label="Create new user"
          >
            + Create User
          </button>
        </div>
      </div>

      <div className="filters-section">
        <SearchBar
          onSearch={(query) => setFilters({ ...filters, search: query })}
          placeholder="Search users by name, email, or phone..."
        />
        <select
          value={filters.role}
          onChange={(e) => setFilters({ ...filters, role: e.target.value })}
          className="filter-select"
        >
          <option value="">All Roles</option>
          <option value="Wallet Client">Wallet Client</option>
          <option value="Admin">Admin</option>
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          className="filter-select"
        >
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="locked">Locked</option>
        </select>
        <button onClick={loadUsers} className="apply-button">Apply Filters</button>
      </div>

      <div className="users-table">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Role</th>
              <th>Status</th>
              <th>KYC Status</th>
              <th>Registered</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan="8" style={{ textAlign: 'center', padding: '40px' }}>
                  No users found
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <tr key={user.id}>
                  <td>{`${user.first_name || ''} ${user.last_name || ''}`.trim() || 'N/A'}</td>
                  <td>{user.email}</td>
                  <td>{user.phone || '-'}</td>
                  <td>
                    <span className={`role-badge role-${(user.role || '').toLowerCase().replace(' ', '-')}`}>
                      {user.role || 'N/A'}
                    </span>
                  </td>
                  <td>
                    <span className={`status-badge status-${user.account_status || 'active'}`}>
                      {user.account_status || 'active'}
                    </span>
                  </td>
                  <td>
                    <span className={user.kyc_status === 'approved' ? 'kyc-verified' : 'kyc-pending'}>
                      {user.kyc_status === 'approved' ? '✓ Verified' : '⚠ Pending'}
                    </span>
                  </td>
                  <td>{new Date(user.created_at).toLocaleDateString()}</td>
                  <td>
                    <div className="action-buttons">
                      <button onClick={() => handleEdit(user)} className="edit-btn">Edit</button>
                      {user.account_status === 'active' ? (
                        <button onClick={() => handleSuspend(user.id)} className="suspend-btn">Suspend</button>
                      ) : (
                        <button onClick={() => handleActivate(user.id)} className="activate-btn">Activate</button>
                      )}
                      <button onClick={() => handleResetPassword(user.id)} className="reset-btn">Reset Password</button>
                      <button onClick={() => handleDelete(user.id)} className="delete-btn">Delete</button>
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
            <h3>{editingUser ? 'Edit User' : 'Create User'}</h3>
            <form onSubmit={editingUser ? handleUpdate : handleCreate}>
              <div className="form-group">
                <label>Email *</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  disabled={!!editingUser}
                />
              </div>
              {!editingUser && (
                <div className="form-group">
                  <label>Password *</label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    required
                    minLength={8}
                  />
                </div>
              )}
              <div className="form-row">
                <div className="form-group">
                  <label>First Name</label>
                  <input
                    type="text"
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Last Name</label>
                  <input
                    type="text"
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Role</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                >
                  <option value="Wallet Client">Wallet Client</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>
              <div className="modal-actions">
                <button type="button" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit">{editingUser ? 'Update' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-RW', {
    style: 'currency',
    currency: 'RWF',
    minimumFractionDigits: 0,
  }).format(amount);
}
