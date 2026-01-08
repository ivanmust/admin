import React, { useState, useEffect } from 'react';
import { adminAPI } from '../services/api';
import './Dashboard.css';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loansStats, setLoansStats] = useState(null);
  const [recentLoans, setRecentLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loansLoading, setLoansLoading] = useState(true);
  const [dateRange, setDateRange] = useState('all');

  useEffect(() => {
    loadStats();
    loadLoansData();
  }, [dateRange]);

  const loadStats = async () => {
    try {
      const params = {};
      if (dateRange !== 'all') {
        const now = new Date();
        let startDate;
        switch (dateRange) {
          case 'today':
            startDate = new Date(now.setHours(0, 0, 0, 0));
            break;
          case 'week':
            startDate = new Date(now.setDate(now.getDate() - 7));
            break;
          case 'month':
            startDate = new Date(now.setMonth(now.getMonth() - 1));
            break;
          default:
            startDate = null;
        }
        if (startDate) {
          params.start_date = startDate.toISOString();
          params.end_date = new Date().toISOString();
        }
      }
      const response = await adminAPI.getDashboardStats(params);
      setStats(response.data);
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadLoansData = async () => {
    try {
      const [statsResponse, loansResponse] = await Promise.all([
        adminAPI.getLoansStats().catch(() => ({ data: null })),
        adminAPI.getAllLoans({ limit: 5 }).catch(() => ({ data: { loans: [] } })),
      ]);
      setLoansStats(statsResponse.data);
      setRecentLoans(loansResponse.data?.loans || []);
    } catch (error) {
      console.error('Error loading loans data:', error);
    } finally {
      setLoansLoading(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading dashboard...</div>;
  }

  const handleExport = () => {
    // Create CSV data
    const csvData = [
      ['Metric', 'Value'],
      ['Total Users', stats?.totalUsers || 0],
      ['Active Users', stats?.activeUsers || 0],
      ['Total Transactions', stats?.totalTransactions || 0],
      ['Total Credit', formatCurrency(stats?.totalCredit || 0)],
      ['Total Debit', formatCurrency(stats?.totalDebit || 0)],
      ['Total Commission', formatCurrency(stats?.totalCommission || 0)],
      ['Pending KYC', stats?.pendingKYC || 0],
      ['G2 Account Balance', formatCurrency(stats?.g2AccountBalance || 0)],
    ];

    const csv = csvData.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dashboard_report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h2>Dashboard</h2>
        <div className="dashboard-controls">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="date-range-select"
          >
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="week">Last 7 Days</option>
            <option value="month">Last 30 Days</option>
          </select>
          <button onClick={loadStats} className="refresh-button">🔄 Refresh</button>
          <button onClick={handleExport} className="export-button">📥 Export CSV</button>
        </div>
      </div>
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">👥</div>
          <div className="stat-content">
            <h3>Total Users</h3>
            <p className="stat-value">{stats?.totalUsers || 0}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">💰</div>
          <div className="stat-content">
            <h3>Total Commission</h3>
            <p className="stat-value">{formatCurrency(stats?.totalCommission || 0)}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">🏦</div>
          <div className="stat-content">
            <h3>Movasafe Central Account</h3>
            <p className="stat-value">{formatCurrency(stats?.g2AccountBalance || 0)}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">✅</div>
          <div className="stat-content">
            <h3>Pending KYC</h3>
            <p className="stat-value">{stats?.pendingKYC || 0}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">📊</div>
          <div className="stat-content">
            <h3>Total Transactions</h3>
            <p className="stat-value">{stats?.totalTransactions || 0}</p>
          </div>
        </div>
      </div>

      <div className="dashboard-sections">
        <div className="section-card">
          <h2>Recent Activity</h2>
          <div className="activity-list">
            {stats?.recentActivity?.map((activity, index) => (
              <div key={index} className="activity-item">
                <span className="activity-icon">{activity.icon}</span>
                <div className="activity-content">
                  <p>{activity.description}</p>
                  <span className="activity-time">{activity.time}</span>
                </div>
              </div>
            )) || <p className="empty-state">No recent activity</p>}
          </div>
        </div>

        <div className="section-card">
          <h2>Quick Actions</h2>
          <div className="quick-actions">
            <button className="action-button" onClick={() => window.location.href = '/kyc'}>
              Review KYC Requests
            </button>
            <button className="action-button" onClick={() => window.location.href = '/transactions'}>
              View Reports
            </button>
          </div>
        </div>
      </div>

      <div className="loans-monitoring-section">
        <div className="section-card loans-section">
          <div className="loans-header">
            <h2>📋 Loans Monitoring</h2>
          </div>
          
          {loansLoading ? (
            <div className="loading">Loading loans data...</div>
          ) : (
            <>
              {loansStats && (
                <div className="loans-stats-grid">
                  <div className="loan-stat-item">
                    <div className="loan-stat-label">Total Loans</div>
                    <div className="loan-stat-value">{loansStats.totalLoans || 0}</div>
                  </div>
                  <div className="loan-stat-item">
                    <div className="loan-stat-label">Active Loans</div>
                    <div className="loan-stat-value active">{loansStats.activeLoans || 0}</div>
                  </div>
                  <div className="loan-stat-item">
                    <div className="loan-stat-label">Pending Loans</div>
                    <div className="loan-stat-value pending">{loansStats.pendingLoans || 0}</div>
                  </div>
                  <div className="loan-stat-item">
                    <div className="loan-stat-label">Overdue Loans</div>
                    <div className="loan-stat-value overdue">{loansStats.overdueLoans || 0}</div>
                  </div>
                  <div className="loan-stat-item">
                    <div className="loan-stat-label">Total Loan Amount</div>
                    <div className="loan-stat-value">{formatCurrency(loansStats.totalLoanAmount || 0)}</div>
                  </div>
                  <div className="loan-stat-item">
                    <div className="loan-stat-label">Total Outstanding</div>
                    <div className="loan-stat-value">{formatCurrency(loansStats.totalOutstanding || 0)}</div>
                  </div>
                </div>
              )}

              <div className="recent-loans">
                <h3>Recent Loans</h3>
                {recentLoans.length > 0 ? (
                  <div className="loans-list">
                    {recentLoans.map((loan, index) => (
                      <div key={loan.id || index} className="loan-item">
                        <div className="loan-item-main">
                          <div className="loan-user">
                            <strong>{loan.userName || loan.user?.name || 'Unknown User'}</strong>
                            <span className="loan-id">#{loan.id || loan.loanId}</span>
                          </div>
                          <div className="loan-amount">{formatCurrency(loan.amount || 0)}</div>
                        </div>
                        <div className="loan-item-details">
                          <span className={`loan-status status-${(loan.status || 'pending').toLowerCase()}`}>
                            {loan.status || 'Pending'}
                          </span>
                          <span className="loan-date">
                            {loan.createdAt ? new Date(loan.createdAt).toLocaleDateString() : 'N/A'}
                          </span>
                          {loan.dueDate && (
                            <span className="loan-due">
                              Due: {new Date(loan.dueDate).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="empty-state">No loans found</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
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
