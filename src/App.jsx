import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Users from './pages/Users';
import Transactions from './pages/Transactions';
import KYC from './pages/KYC';
import G2Account from './pages/G2Account';
import Roles from './pages/Roles';
import AuditLogs from './pages/AuditLogs';
import Notifications from './pages/Notifications';
import ApiKeys from './pages/ApiKeys';
import Settings from './pages/Settings';
import Content from './pages/Content';
import Security from './pages/Security';
import Layout from './components/Layout';

function PrivateRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  
  // Wait for auth check to complete before redirecting
  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh',
        fontSize: '18px',
        color: '#666'
      }}>
        Loading...
      </div>
    );
  }
  
  return isAuthenticated ? children : <Navigate to="/login" />;
}

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Router
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true,
          }}
        >
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/*"
            element={
              <PrivateRoute>
                <Layout>
                  <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/users" element={<Users />} />
                    <Route path="/transactions" element={<Transactions />} />
                    <Route path="/kyc" element={<KYC />} />
                    <Route path="/g2account" element={<G2Account />} />
                    <Route path="/roles" element={<Roles />} />
                    <Route path="/audit" element={<AuditLogs />} />
                    <Route path="/notifications" element={<Notifications />} />
                    <Route path="/apikeys" element={<ApiKeys />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="/content" element={<Content />} />
                    <Route path="/security" element={<Security />} />
                  </Routes>
                </Layout>
              </PrivateRoute>
            }
          />
        </Routes>
      </Router>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
