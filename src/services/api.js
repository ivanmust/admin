import axios from 'axios';

// Use relative path when using Vite proxy, or absolute URL from env
const API_BASE_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '/api' : 'http://localhost:3001/api');

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('admin_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle response errors (401 = unauthorized, remove token)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('admin_token');
      // Redirect to login if not already there
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
};

// Admin API
export const adminAPI = {
  // Users
  getAllUsers: (params) => api.get('/admin/users', { params }),
  getUserById: (id) => api.get(`/admin/users/${id}`),
  createUser: (data) => api.post('/admin/users', data),
  updateUser: (id, data) => api.put(`/admin/users/${id}`, data),
  deleteUser: (id) => api.delete(`/admin/users/${id}`),
  suspendUser: (id, data) => api.post(`/admin/users/${id}/suspend`, data),
  activateUser: (id) => api.post(`/admin/users/${id}/activate`),
  resetPassword: (id, data) => api.post(`/admin/users/${id}/reset-password`, data),
  getUserActivity: (id, params) => api.get(`/admin/users/${id}/activity`, { params }),

  // Transactions
  getAllTransactions: (params) => api.get('/admin/transactions', { params }),

  // KYC
  getPendingKYC: () => api.get('/kyc/pending'),
  approveKYC: (userId) => api.post(`/kyc/approve/${userId}`),
  rejectKYC: (userId, reason) => api.post(`/kyc/reject/${userId}`, { reason }),

  // Dashboard Stats
  getDashboardStats: (params) => api.get('/admin/dashboard', { params }),

  // G2 Central Bank Account
  getG2Balance: () => api.get('/g2account/balance'),
  fundG2Account: (data) => api.post('/g2account/fund', data),
  getG2Transactions: (params) => api.get('/g2account/transactions', { params }),
  getG2Summary: () => api.get('/g2account/summary'),
  createG2Account: (data) => api.post('/g2account/create', data),

  // Loans
  getLoansStats: () => api.get('/admin/loans/stats'),
  getAllLoans: (params) => api.get('/admin/loans', { params }),
};

// Roles API
export const rolesAPI = {
  getAllRoles: () => api.get('/roles'),
  getRoleById: (id) => api.get(`/roles/${id}`),
  createRole: (data) => api.post('/roles', data),
  updateRole: (id, data) => api.put(`/roles/${id}`, data),
  deleteRole: (id) => api.delete(`/roles/${id}`),
  getAllPermissions: () => api.get('/roles/permissions/all'),
};

// Audit API
export const auditAPI = {
  getLogs: (params) => api.get('/audit', { params }),
  getLogById: (id) => api.get(`/audit/${id}`),
  exportLogs: (params) => api.get('/audit/export/csv', { params, responseType: 'blob' }),
};

// Notifications API
export const notificationsAPI = {
  getAll: (params) => api.get('/notifications', { params }),
  send: (data) => api.post('/notifications/send', data),
  getTemplates: () => api.get('/notifications/templates'),
  createTemplate: (data) => api.post('/notifications/templates', data),
  updateTemplate: (id, data) => api.put(`/notifications/templates/${id}`, data),
  delete: (id) => api.delete(`/notifications/${id}`),
};

// API Keys API
export const apiKeysAPI = {
  getAll: () => api.get('/apikeys'),
  create: (data) => api.post('/apikeys', data),
  delete: (id) => api.delete(`/apikeys/${id}`),
  revoke: (id) => api.post(`/apikeys/${id}/revoke`),
};

// Settings API
export const settingsAPI = {
  getAll: (params) => api.get('/settings', { params }),
  getByKey: (key) => api.get(`/settings/${key}`),
  update: (key, data) => api.put(`/settings/${key}`, data),
  delete: (key) => api.delete(`/settings/${key}`),
  initialize: () => api.post('/settings/initialize'),
};

// Content API
export const contentAPI = {
  getAll: (params) => api.get('/content', { params }),
  getById: (id) => api.get(`/content/${id}`),
  create: (data) => api.post('/content', data),
  update: (id, data) => api.put(`/content/${id}`, data),
  delete: (id) => api.delete(`/content/${id}`),
  approve: (id) => api.post(`/content/${id}/approve`),
  publish: (id) => api.post(`/content/${id}/publish`),
};

// Security API
export const securityAPI = {
  getPasswordPolicy: () => api.get('/security/password-policy'),
  setupMFA: () => api.post('/security/mfa/setup'),
  verifyMFA: (data) => api.post('/security/mfa/verify', data),
  disableMFA: (data) => api.post('/security/mfa/disable', data),
  getSessions: () => api.get('/security/sessions'),
  revokeSession: (id) => api.delete(`/security/sessions/${id}`),
  revokeAllSessions: () => api.post('/security/sessions/revoke-all'),
};

export default api;
