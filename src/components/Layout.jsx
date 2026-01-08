import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Layout.css';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();

  const isActive = (path) => location.pathname === path;

  return (
    <div className="layout">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sidebar-header">
          <h2>Movasafe</h2>
          <p>Admin Dashboard</p>
        </div>

        <nav className="sidebar-nav">
          <Link to="/" className={isActive('/') ? 'active' : ''}>
            <span className="icon">📊</span>
            Dashboard
          </Link>
          <Link to="/users" className={isActive('/users') ? 'active' : ''}>
            <span className="icon">👥</span>
            Users
          </Link>
          <Link to="/transactions" className={isActive('/transactions') ? 'active' : ''}>
            <span className="icon">💰</span>
            Transactions
          </Link>
          <Link to="/kyc" className={isActive('/kyc') ? 'active' : ''}>
            <span className="icon">✅</span>
            KYC Verification
          </Link>
          <Link to="/g2account" className={isActive('/g2account') ? 'active' : ''}>
            <span className="icon">🏦</span>
            Movasafe Central Account
          </Link>
          <div className="nav-divider"></div>
          <Link to="/roles" className={isActive('/roles') ? 'active' : ''}>
            <span className="icon">🔑</span>
            Roles & Permissions
          </Link>
          <Link to="/notifications" className={isActive('/notifications') ? 'active' : ''}>
            <span className="icon">📧</span>
            Notifications
          </Link>
          <Link to="/audit" className={isActive('/audit') ? 'active' : ''}>
            <span className="icon">📋</span>
            Audit Logs
          </Link>
          <Link to="/apikeys" className={isActive('/apikeys') ? 'active' : ''}>
            <span className="icon">🔐</span>
            API Keys
          </Link>
          <Link to="/settings" className={isActive('/settings') ? 'active' : ''}>
            <span className="icon">⚙️</span>
            Settings
          </Link>
          <Link to="/content" className={isActive('/content') ? 'active' : ''}>
            <span className="icon">📄</span>
            Content
          </Link>
          <Link to="/security" className={isActive('/security') ? 'active' : ''}>
            <span className="icon">🔒</span>
            Security
          </Link>
        </nav>

        <div className="sidebar-footer">
          <div className="user-info">
            <p className="user-name">{user?.email || 'Admin'}</p>
            <p className="user-role">{user?.role?.replace('Fintech Admin', 'Movasafe Admin') || user?.role || 'Administrator'}</p>
          </div>
          <button onClick={logout} className="logout-button">
            Logout
          </button>
        </div>
      </aside>

      <main className="main-content" id="main-content">
        <header className="top-header">
          <h1>{getPageTitle(location.pathname)}</h1>
        </header>
        <div className="content-area">
          {children}
        </div>
      </main>
    </div>
  );
}

function getPageTitle(path) {
  const titles = {
    '/': 'Dashboard',
    '/users': 'User Management',
    '/transactions': 'Transactions & Reports',
    '/kyc': 'KYC Verification',
    '/g2account': 'Movasafe Central Bank Account',
    '/roles': 'Roles & Permissions',
    '/notifications': 'Notifications',
    '/audit': 'Audit Logs',
    '/apikeys': 'API Keys',
    '/settings': 'System Settings',
    '/content': 'Content Management',
    '/security': 'Security Settings',
  };
  return titles[path] || 'Admin Dashboard';
}
