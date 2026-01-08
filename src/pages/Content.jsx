import React, { useState, useEffect } from 'react';
import { contentAPI } from '../services/api';
import './Content.css';

export default function Content() {
  const [content, setContent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ type: '', status: '', search: '' });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingContent, setEditingContent] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    type: 'article',
    content: '',
    status: 'draft',
  });
  const [pagination, setPagination] = useState({});

  useEffect(() => {
    loadContent();
  }, [filters]);

  const loadContent = async () => {
    try {
      const params = { ...filters, page: 1, limit: 50 };
      Object.keys(params).forEach(key => {
        if (params[key] === '' || params[key] === null) delete params[key];
      });
      const response = await contentAPI.getAll(params);
      setContent(response.data.content || []);
      setPagination(response.data.pagination || {});
    } catch (error) {
      console.error('Error loading content:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await contentAPI.create(formData);
      alert('Content created successfully!');
      setShowCreateModal(false);
      setFormData({ title: '', type: 'article', content: '', status: 'draft' });
      loadContent();
    } catch (error) {
      alert('Failed to create content: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await contentAPI.update(editingContent.id, formData);
      alert('Content updated successfully!');
      setShowCreateModal(false);
      setEditingContent(null);
      loadContent();
    } catch (error) {
      alert('Failed to update content: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleApprove = async (id) => {
    try {
      await contentAPI.approve(id);
      alert('Content approved!');
      loadContent();
    } catch (error) {
      alert('Failed to approve content: ' + (error.response?.data?.error || error.message));
    }
  };

  const handlePublish = async (id) => {
    try {
      await contentAPI.publish(id);
      alert('Content published!');
      loadContent();
    } catch (error) {
      alert('Failed to publish content: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this content?')) return;
    try {
      await contentAPI.delete(id);
      alert('Content deleted successfully!');
      loadContent();
    } catch (error) {
      alert('Failed to delete content: ' + (error.response?.data?.error || error.message));
    }
  };

  if (loading && content.length === 0) {
    return <div className="loading">Loading content...</div>;
  }

  return (
    <div className="content-page">
      <div className="page-header">
        <h2>Content Management</h2>
        <button onClick={() => {
          setEditingContent(null);
          setFormData({ title: '', type: 'article', content: '', status: 'draft' });
          setShowCreateModal(true);
        }} className="create-button">
          + Create Content
        </button>
      </div>

      <div className="filters-section">
        <input
          type="text"
          placeholder="Search content..."
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
          className="search-input"
        />
        <select
          value={filters.type}
          onChange={(e) => setFilters({ ...filters, type: e.target.value })}
          className="filter-select"
        >
          <option value="">All Types</option>
          <option value="article">Article</option>
          <option value="media">Media</option>
          <option value="document">Document</option>
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          className="filter-select"
        >
          <option value="">All Status</option>
          <option value="draft">Draft</option>
          <option value="review">Review</option>
          <option value="approved">Approved</option>
          <option value="published">Published</option>
        </select>
        <button onClick={loadContent} className="apply-button">Apply Filters</button>
      </div>

      <div className="content-grid">
        {content.length === 0 ? (
          <div className="empty-state">No content found</div>
        ) : (
          content.map((item) => (
            <div key={item.id} className="content-card">
              <div className="content-header">
                <h3>{item.title}</h3>
                <span className={`status-badge status-${item.status}`}>
                  {item.status}
                </span>
              </div>
              <div className="content-meta">
                <span>Type: {item.type}</span>
                <span>Created: {new Date(item.created_at).toLocaleDateString()}</span>
              </div>
              <div className="content-preview">
                {item.content ? (
                  item.content.length > 100 
                    ? item.content.substring(0, 100) + '...'
                    : item.content
                ) : 'No content'}
              </div>
              <div className="content-actions">
                <button onClick={() => {
                  setEditingContent(item);
                  setFormData({
                    title: item.title,
                    type: item.type,
                    content: item.content || '',
                    status: item.status,
                  });
                  setShowCreateModal(true);
                }} className="edit-btn">Edit</button>
                {item.status === 'review' && (
                  <button onClick={() => handleApprove(item.id)} className="approve-btn">Approve</button>
                )}
                {item.status === 'approved' && (
                  <button onClick={() => handlePublish(item.id)} className="publish-btn">Publish</button>
                )}
                <button onClick={() => handleDelete(item.id)} className="delete-btn">Delete</button>
              </div>
            </div>
          ))
        )}
      </div>

      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content large" onClick={(e) => e.stopPropagation()}>
            <h3>{editingContent ? 'Edit Content' : 'Create Content'}</h3>
            <form onSubmit={editingContent ? handleUpdate : handleCreate}>
              <div className="form-group">
                <label>Title *</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Type *</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    required
                  >
                    <option value="article">Article</option>
                    <option value="media">Media</option>
                    <option value="document">Document</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="draft">Draft</option>
                    <option value="review">Review</option>
                    <option value="approved">Approved</option>
                    <option value="published">Published</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Content</label>
                <textarea
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  rows="10"
                />
              </div>
              <div className="modal-actions">
                <button type="button" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit">{editingContent ? 'Update' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

