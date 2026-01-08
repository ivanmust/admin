import React, { useState, useEffect } from 'react';
import { adminAPI } from '../services/api';
import './KYC.css';

export default function KYC() {
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);

  useEffect(() => {
    loadPending();
  }, []);

  const loadPending = async () => {
    try {
      setLoading(true);
      const response = await adminAPI.getPendingKYC();
      const pendingData = response.data?.pending || [];
      setPending(pendingData);
    } catch (error) {
      console.error('Error loading pending KYC:', error);
      setPending([]); // Set empty array on error
      alert('Failed to load KYC requests: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (userId) => {
    setActionLoading(userId);
    try {
      await adminAPI.approveKYC(userId);
      await loadPending();
      alert('KYC approved successfully!');
    } catch (error) {
      alert('Failed to approve KYC: ' + (error.response?.data?.error || error.message));
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (userId) => {
    const reason = prompt('Enter rejection reason:');
    if (!reason) return;

    setActionLoading(userId);
    try {
      await adminAPI.rejectKYC(userId, reason);
      await loadPending();
      alert('KYC rejected.');
    } catch (error) {
      alert('Failed to reject KYC: ' + (error.response?.data?.error || error.message));
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return <div className="loading">Loading KYC requests...</div>;
  }

  return (
    <div className="kyc-page">
      <div className="page-header">
        <h2>KYC Verification Requests</h2>
        <button onClick={loadPending} className="refresh-button">
          Refresh
        </button>
      </div>

      {pending.length === 0 ? (
        <div className="empty-state">
          <p>No pending KYC requests</p>
        </div>
      ) : (
        <div className="kyc-table">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Submitted</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pending.map((user) => (
                <tr key={user.id}>
                  <td>{user.name || 'N/A'}</td>
                  <td>{user.email || 'N/A'}</td>
                  <td>{user.phone || 'N/A'}</td>
                  <td>
                    {user.role && (
                      <span className={`role-badge role-${user.role.toLowerCase()}`}>
                        {user.role}
                      </span>
                    )}
                  </td>
                  <td>
                    {user.submitted_at 
                      ? new Date(user.submitted_at).toLocaleString()
                      : 'N/A'}
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button
                        onClick={() => handleApprove(user.id)}
                        disabled={actionLoading === user.id}
                        className="approve-button"
                      >
                        {actionLoading === user.id ? 'Processing...' : 'Approve'}
                      </button>
                      <button
                        onClick={() => handleReject(user.id)}
                        disabled={actionLoading === user.id}
                        className="reject-button"
                      >
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
