import React, { useState, useEffect } from 'react';
import { auditAPI } from '../services/api';
import './AuditLogs.css';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    page: 1,
    limit: 50,
    action: '',
    resource_type: '',
    status: '',
    start_date: '',
    end_date: '',
    search: '',
  });
  const [pagination, setPagination] = useState({});

  useEffect(() => {
    loadLogs();
  }, [filters.page]);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const params = { ...filters };
      Object.keys(params).forEach(key => {
        if (params[key] === '' || params[key] === null) delete params[key];
      });
      const response = await auditAPI.getLogs(params);
      setLogs(response.data.logs || []);
      setPagination(response.data.pagination || {});
    } catch (error) {
      console.error('Error loading audit logs:', error);
      alert('Failed to load audit logs: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value, page: 1 }));
  };

  const handleExport = async () => {
    try {
      const params = { ...filters };
      Object.keys(params).forEach(key => {
        if (params[key] === '' || params[key] === null || key === 'page' || key === 'limit') delete params[key];
      });
      const response = await auditAPI.exportLogs(params);
      const blob = new Blob([response.data], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit_logs_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      alert('Failed to export logs: ' + (error.response?.data?.error || error.message));
    }
  };

  if (loading && logs.length === 0) {
    return <div className="loading">Loading audit logs...</div>;
  }

  return (
    <div className="audit-logs-page">
      <div className="page-header">
        <h2>Audit Logs</h2>
        <div className="header-actions">
          <button onClick={handleExport} className="export-button">Export CSV</button>
          <button onClick={loadLogs} className="refresh-button">Refresh</button>
        </div>
      </div>

      <div className="filters-section">
        <div className="filter-row">
          <input
            type="text"
            placeholder="Search..."
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            className="filter-input"
          />
          <select
            value={filters.action}
            onChange={(e) => handleFilterChange('action', e.target.value)}
            className="filter-select"
          >
            <option value="">All Actions</option>
            <option value="CREATE_USER">Create User</option>
            <option value="UPDATE_USER">Update User</option>
            <option value="DELETE_USER">Delete User</option>
            <option value="SUSPEND_USER">Suspend User</option>
            <option value="CREATE_ROLE">Create Role</option>
            <option value="UPDATE_ROLE">Update Role</option>
            <option value="SEND_NOTIFICATIONS">Send Notifications</option>
            <option value="CREATE_API_KEY">Create API Key</option>
          </select>
          <select
            value={filters.resource_type}
            onChange={(e) => handleFilterChange('resource_type', e.target.value)}
            className="filter-select"
          >
            <option value="">All Resources</option>
            <option value="users">Users</option>
            <option value="roles">Roles</option>
            <option value="notifications">Notifications</option>
            <option value="api_keys">API Keys</option>
            <option value="settings">Settings</option>
          </select>
          <select
            value={filters.status}
            onChange={(e) => handleFilterChange('status', e.target.value)}
            className="filter-select"
          >
            <option value="">All Status</option>
            <option value="success">Success</option>
            <option value="failure">Failure</option>
            <option value="error">Error</option>
          </select>
          <input
            type="date"
            value={filters.start_date}
            onChange={(e) => handleFilterChange('start_date', e.target.value)}
            className="filter-input"
            placeholder="Start Date"
          />
          <input
            type="date"
            value={filters.end_date}
            onChange={(e) => handleFilterChange('end_date', e.target.value)}
            className="filter-input"
            placeholder="End Date"
          />
          <button onClick={loadLogs} className="apply-filters-button">Apply Filters</button>
        </div>
      </div>

      <div className="logs-table">
        <table>
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>User</th>
              <th>Action</th>
              <th>Resource</th>
              <th>Status</th>
              <th>IP Address</th>
              <th>Duration</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center', padding: '40px' }}>
                  No audit logs found
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id}>
                  <td>{new Date(log.created_at).toLocaleString()}</td>
                  <td>
                    {log.user ? (
                      <span>{log.user.email || `${log.user.first_name} ${log.user.last_name}`}</span>
                    ) : (
                      <span style={{ color: '#999' }}>System</span>
                    )}
                  </td>
                  <td>
                    <span className={`action-badge action-${log.action.toLowerCase().replace('_', '-')}`}>
                      {log.action}
                    </span>
                  </td>
                  <td>
                    {log.resource_type && (
                      <span>{log.resource_type} {log.resource_id ? `#${log.resource_id}` : ''}</span>
                    )}
                  </td>
                  <td>
                    <span className={`status-badge status-${log.status}`}>
                      {log.status}
                    </span>
                  </td>
                  <td>{log.ip_address || '-'}</td>
                  <td>{log.duration_ms ? `${log.duration_ms}ms` : '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination.totalPages > 1 && (
        <div className="pagination">
          <button
            onClick={() => setFilters(prev => ({ ...prev, page: prev.page - 1 }))}
            disabled={filters.page === 1}
          >
            Previous
          </button>
          <span>Page {pagination.page} of {pagination.totalPages}</span>
          <button
            onClick={() => setFilters(prev => ({ ...prev, page: prev.page + 1 }))}
            disabled={filters.page >= pagination.totalPages}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

