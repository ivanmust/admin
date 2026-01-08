import React, { useState, useEffect } from 'react';
import { securityAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './Security.css';

export default function Security() {
  const { user } = useAuth();
  const [passwordPolicy, setPasswordPolicy] = useState({});
  const [mfaSetup, setMfaSetup] = useState(null);
  const [mfaToken, setMfaToken] = useState('');
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mfaEnabled, setMfaEnabled] = useState(user?.mfa_enabled || false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [policyResponse, sessionsResponse] = await Promise.all([
        securityAPI.getPasswordPolicy(),
        securityAPI.getSessions(),
      ]);
      setPasswordPolicy(policyResponse.data.policy || {});
      setSessions(sessionsResponse.data.sessions || []);
    } catch (error) {
      console.error('Error loading security data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSetupMFA = async () => {
    try {
      const response = await securityAPI.setupMFA();
      setMfaSetup(response.data);
    } catch (error) {
      alert('Failed to setup MFA: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleVerifyMFA = async () => {
    // Validate token format
    const trimmedToken = mfaToken.trim();
    if (!trimmedToken || trimmedToken.length !== 6 || !/^\d+$/.test(trimmedToken)) {
      alert('Please enter a valid 6-digit code');
      return;
    }

    if (!mfaSetup || !mfaSetup.secret) {
      alert('MFA setup data is missing. Please setup MFA again.');
      return;
    }

    try {
      const response = await securityAPI.verifyMFA({ 
        token: trimmedToken, 
        secret: mfaSetup.secret 
      });
      alert('MFA enabled successfully!');
      setMfaEnabled(true);
      setMfaSetup(null);
      setMfaToken('');
      loadData();
    } catch (error) {
      const errorMessage = error.response?.data?.error || error.message || 'Unknown error';
      alert(`Failed to verify MFA: ${errorMessage}\n\nPlease make sure:\n- The code is from your authenticator app\n- The code hasn't expired (codes refresh every 30 seconds)\n- You entered all 6 digits correctly`);
    }
  };

  const handleDisableMFA = async () => {
    const password = prompt('Enter your password to disable MFA:');
    if (!password) return;
    try {
      await securityAPI.disableMFA({ password });
      alert('MFA disabled successfully!');
      setMfaEnabled(false);
      loadData();
    } catch (error) {
      alert('Failed to disable MFA: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleRevokeSession = async (id) => {
    if (!confirm('Revoke this session?')) return;
    try {
      await securityAPI.revokeSession(id);
      alert('Session revoked!');
      loadData();
    } catch (error) {
      alert('Failed to revoke session: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleRevokeAllSessions = async () => {
    if (!confirm('Revoke all other sessions? You will need to login again.')) return;
    try {
      await securityAPI.revokeAllSessions();
      alert('All sessions revoked!');
      loadData();
    } catch (error) {
      alert('Failed to revoke sessions: ' + (error.response?.data?.error || error.message));
    }
  };

  if (loading) {
    return <div className="loading">Loading security settings...</div>;
  }

  return (
    <div className="security-page">
      <div className="page-header">
        <h2>Security Settings</h2>
      </div>

      <div className="security-sections">
        <div className="security-card">
          <h3>Password Policy</h3>
          <div className="policy-list">
            <div className="policy-item">
              <span>Minimum Length:</span>
              <strong>{passwordPolicy.password_min_length || 8} characters</strong>
            </div>
            <div className="policy-item">
              <span>Require Uppercase:</span>
              <strong>{passwordPolicy.password_require_uppercase ? 'Yes' : 'No'}</strong>
            </div>
            <div className="policy-item">
              <span>Require Lowercase:</span>
              <strong>{passwordPolicy.password_require_lowercase ? 'Yes' : 'No'}</strong>
            </div>
            <div className="policy-item">
              <span>Require Numbers:</span>
              <strong>{passwordPolicy.password_require_numbers ? 'Yes' : 'No'}</strong>
            </div>
            <div className="policy-item">
              <span>Require Symbols:</span>
              <strong>{passwordPolicy.password_require_symbols ? 'Yes' : 'No'}</strong>
            </div>
          </div>
          <p className="note">Configure password policy in System Settings</p>
        </div>

        <div className="security-card">
          <h3>Multi-Factor Authentication (MFA)</h3>
          {mfaEnabled ? (
            <div className="mfa-status enabled">
              <p>✅ MFA is enabled for your account</p>
              <button onClick={handleDisableMFA} className="disable-button">
                Disable MFA
              </button>
            </div>
          ) : (
            <div className="mfa-status disabled">
              <p>⚠️ MFA is not enabled</p>
              {!mfaSetup ? (
                <button onClick={handleSetupMFA} className="setup-button">
                  Setup MFA
                </button>
              ) : (
                <div className="mfa-setup">
                  <p>Scan this QR code with your authenticator app:</p>
                  <img src={mfaSetup.qrCode} alt="MFA QR Code" className="qr-code" />
                  <p>Or enter this code manually: <code>{mfaSetup.manualEntryKey}</code></p>
                  <div className="verify-section">
                    <input
                      type="text"
                      placeholder="Enter 6-digit code"
                      value={mfaToken}
                      onChange={(e) => {
                        // Only allow digits and limit to 6 characters
                        const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                        setMfaToken(value);
                      }}
                      maxLength="6"
                      className="mfa-input"
                      pattern="[0-9]{6}"
                      inputMode="numeric"
                    />
                    <button onClick={handleVerifyMFA} className="verify-button">
                      Verify & Enable
                    </button>
                    <button onClick={() => setMfaSetup(null)} className="cancel-button">
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="security-card">
          <h3>Active Sessions</h3>
          <div className="sessions-list">
            {sessions.length === 0 ? (
              <p className="empty-state">No active sessions</p>
            ) : (
              <>
                <div className="sessions-header">
                  <span>{sessions.length} active session(s)</span>
                  {sessions.length > 1 && (
                    <button onClick={handleRevokeAllSessions} className="revoke-all-button">
                      Revoke All Others
                    </button>
                  )}
                </div>
                {sessions.map((session) => (
                  <div key={session.id} className="session-item">
                    <div className="session-info">
                      <div>
                        <strong>IP Address:</strong> {session.ip_address || 'Unknown'}
                      </div>
                      <div>
                        <strong>User Agent:</strong> {session.user_agent || 'Unknown'}
                      </div>
                      <div>
                        <strong>Created:</strong> {new Date(session.created_at).toLocaleString()}
                      </div>
                      <div>
                        <strong>Expires:</strong> {new Date(session.expires_at).toLocaleString()}
                      </div>
                    </div>
                    <button
                      onClick={() => handleRevokeSession(session.id)}
                      className="revoke-button"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

