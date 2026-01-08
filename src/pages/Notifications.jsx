import React, { useState, useEffect } from 'react';
import { notificationsAPI } from '../services/api';
import './Notifications.css';

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showSendModal, setShowSendModal] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [formData, setFormData] = useState({
    type: 'email',
    recipient_ids: [],
    recipient_emails: '',
    recipient_phones: '',
    subject: '',
    body: '',
    template_id: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [notifsResponse, templatesResponse] = await Promise.all([
        notificationsAPI.getAll({ limit: 100 }),
        notificationsAPI.getTemplates(),
      ]);
      setNotifications(notifsResponse.data.notifications || []);
      setTemplates(templatesResponse.data.templates || []);
    } catch (error) {
      console.error('Error loading notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    try {
      const data = {
        ...formData,
        recipient_emails: formData.recipient_emails.split(',').map(e => e.trim()).filter(Boolean),
        recipient_phones: formData.recipient_phones.split(',').map(p => p.trim()).filter(Boolean),
      };
      await notificationsAPI.send(data);
      alert('Notification(s) sent successfully!');
      setShowSendModal(false);
      setFormData({
        type: 'email',
        recipient_ids: [],
        recipient_emails: '',
        recipient_phones: '',
        subject: '',
        body: '',
        template_id: '',
      });
      loadData();
    } catch (error) {
      alert('Failed to send notification: ' + (error.response?.data?.error || error.message));
    }
  };

  if (loading) {
    return <div className="loading">Loading notifications...</div>;
  }

  return (
    <div className="notifications-page">
      <div className="page-header">
        <h2>Notifications</h2>
        <div className="header-actions">
          <button onClick={() => setShowTemplateModal(true)} className="template-button">
            Manage Templates
          </button>
          <button onClick={() => setShowSendModal(true)} className="send-button">
            Send Notification
          </button>
        </div>
      </div>

      <div className="notifications-table">
        <table>
          <thead>
            <tr>
              <th>Type</th>
              <th>Recipient</th>
              <th>Subject</th>
              <th>Status</th>
              <th>Sent At</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {notifications.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', padding: '40px' }}>
                  No notifications found
                </td>
              </tr>
            ) : (
              notifications.map((notif) => (
                <tr key={notif.id}>
                  <td>
                    <span className={`type-badge type-${notif.type}`}>
                      {notif.type}
                    </span>
                  </td>
                  <td>
                    {notif.recipient_email || notif.recipient_phone || 'N/A'}
                  </td>
                  <td>{notif.subject || '-'}</td>
                  <td>
                    <span className={`status-badge status-${notif.status}`}>
                      {notif.status}
                    </span>
                  </td>
                  <td>
                    {notif.sent_at ? new Date(notif.sent_at).toLocaleString() : '-'}
                  </td>
                  <td>
                    <button
                      onClick={() => {
                        if (confirm('Delete this notification?')) {
                          notificationsAPI.delete(notif.id).then(() => loadData());
                        }
                      }}
                      className="delete-button"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showSendModal && (
        <div className="modal-overlay" onClick={() => setShowSendModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Send Notification</h3>
            <form onSubmit={handleSend}>
              <div className="form-group">
                <label>Type *</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  required
                >
                  <option value="email">Email</option>
                  <option value="sms">SMS</option>
                  <option value="push">Push</option>
                </select>
              </div>
              <div className="form-group">
                <label>Template (Optional)</label>
                <select
                  value={formData.template_id}
                  onChange={(e) => setFormData({ ...formData, template_id: e.target.value })}
                >
                  <option value="">None</option>
                  {templates.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Recipient Emails (comma-separated)</label>
                <input
                  type="text"
                  value={formData.recipient_emails}
                  onChange={(e) => setFormData({ ...formData, recipient_emails: e.target.value })}
                  placeholder="email1@example.com, email2@example.com"
                />
              </div>
              <div className="form-group">
                <label>Recipient Phones (comma-separated)</label>
                <input
                  type="text"
                  value={formData.recipient_phones}
                  onChange={(e) => setFormData({ ...formData, recipient_phones: e.target.value })}
                  placeholder="+250788123456, +250788123457"
                />
              </div>
              <div className="form-group">
                <label>Subject</label>
                <input
                  type="text"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Body *</label>
                <textarea
                  value={formData.body}
                  onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                  rows="5"
                  required
                />
              </div>
              <div className="modal-actions">
                <button type="button" onClick={() => setShowSendModal(false)}>Cancel</button>
                <button type="submit">Send</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

