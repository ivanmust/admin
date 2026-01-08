import React, { useState, useEffect } from 'react';
import { adminAPI } from '../services/api';
import './G2Account.css';

export default function G2Account() {
  const [account, setAccount] = useState(null);
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fundAmount, setFundAmount] = useState('');
  const [fundDescription, setFundDescription] = useState('');
  const [funding, setFunding] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [balanceResponse, summaryResponse, transactionsResponse] = await Promise.all([
        adminAPI.getG2Balance(),
        adminAPI.getG2Summary(),
        adminAPI.getG2Transactions(),
      ]);
      setAccount(balanceResponse.data?.account);
      setSummary(summaryResponse.data);
      setTransactions(transactionsResponse.data?.transactions || []);
    } catch (error) {
      console.error('Error loading Movasafe account data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFund = async (e) => {
    e.preventDefault();
    if (!fundAmount || parseFloat(fundAmount) <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    setFunding(true);
    try {
      await adminAPI.fundG2Account({
        amount: parseFloat(fundAmount),
        description: fundDescription || 'Fund transfer from Central Bank',
      });
      alert('Movasafe account funded successfully!');
      setFundAmount('');
      setFundDescription('');
      await loadData();
    } catch (error) {
      alert('Failed to fund account: ' + (error.response?.data?.error || error.message));
    } finally {
      setFunding(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading Movasafe account...</div>;
  }

  return (
    <div className="g2-account-page">
      <div className="page-header">
        <h2>Movasafe Central Bank Account</h2>
        <button onClick={loadData} className="refresh-button">
          Refresh
        </button>
      </div>

      {account && (
        <div className="account-card">
          <h3>Account Information</h3>
          <div className="account-info">
            <div className="info-row">
              <span className="label">Account Number:</span>
              <span className="value">{account.account_number}</span>
            </div>
            <div className="info-row">
              <span className="label">Account Name:</span>
              <span className="value">{account.account_name}</span>
            </div>
            <div className="info-row">
              <span className="label">Bank:</span>
              <span className="value">{account.bank_name}</span>
            </div>
            <div className="info-row">
              <span className="label">Currency:</span>
              <span className="value">{account.currency}</span>
            </div>
            <div className="info-row balance-row">
              <span className="label">Current Balance:</span>
              <span className="value balance-value">{formatCurrency(account.balance)}</span>
            </div>
          </div>
        </div>
      )}

      {summary && (
        <div className="summary-card">
          <h3>Account Statistics</h3>
          <div className="stats-grid">
            <div className="stat-item">
              <span className="stat-label">Total Funded:</span>
              <span className="stat-value">{formatCurrency(summary.statistics.totalFunded)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Total Withdrawn:</span>
              <span className="stat-value">{formatCurrency(summary.statistics.totalWithdrawn)}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Total Transactions:</span>
              <span className="stat-value">{summary.statistics.totalTransactions}</span>
            </div>
          </div>
        </div>
      )}

      <div className="fund-card">
        <h3>Fund Account (From Central Bank)</h3>
        <form onSubmit={handleFund}>
          <div className="form-group">
            <label>Amount (RWF)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={fundAmount}
              onChange={(e) => setFundAmount(e.target.value)}
              placeholder="Enter amount"
              required
            />
          </div>
          <div className="form-group">
            <label>Description (Optional)</label>
            <input
              type="text"
              value={fundDescription}
              onChange={(e) => setFundDescription(e.target.value)}
              placeholder="Fund transfer from Central Bank"
            />
          </div>
          <button type="submit" disabled={funding} className="fund-button">
            {funding ? 'Processing...' : 'Fund Account'}
          </button>
        </form>
      </div>

      <div className="transactions-section">
        <h3>Transaction History</h3>
        <div className="transactions-table">
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>Amount</th>
                <th>Balance Before</th>
                <th>Balance After</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx) => (
                <tr key={tx.id}>
                  <td>
                    <span className={`type-badge type-${tx.transaction_type.toLowerCase()}`}>
                      {tx.transaction_type}
                    </span>
                  </td>
                  <td>{formatCurrency(tx.amount)}</td>
                  <td>{formatCurrency(tx.balance_before)}</td>
                  <td>{formatCurrency(tx.balance_after)}</td>
                  <td>{new Date(tx.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
