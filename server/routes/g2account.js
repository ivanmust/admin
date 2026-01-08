import express from 'express';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// Apply authentication and admin check to all routes
router.use(authenticateToken);
router.use(requireAdmin);

// Get G2 account balance
router.get('/balance', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM g2_accounts 
       ORDER BY created_at DESC 
       LIMIT 1`
    );

    if (result.rows.length === 0) {
      return res.json({ 
        account: {
          account_number: 'N/A',
          account_name: 'G2 Central Bank Account',
          bank_name: 'Central Bank',
          currency: 'RWF',
          balance: 0,
        }
      });
    }

    res.json({ account: result.rows[0] });
  } catch (error) {
    console.error('Get G2 balance error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get G2 account summary
router.get('/summary', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        COUNT(*) as totalTransactions,
        SUM(CASE WHEN transaction_type = 'credit' THEN amount ELSE 0 END) as totalFunded,
        SUM(CASE WHEN transaction_type = 'debit' THEN amount ELSE 0 END) as totalWithdrawn
      FROM g2_transactions
    `);

    res.json({
      statistics: {
        totalTransactions: parseInt(result.rows[0]?.totalTransactions || 0),
        totalFunded: parseFloat(result.rows[0]?.totalFunded || 0),
        totalWithdrawn: parseFloat(result.rows[0]?.totalWithdrawn || 0),
      },
    });
  } catch (error) {
    console.error('Get G2 summary error:', error);
    res.json({
      statistics: {
        totalTransactions: 0,
        totalFunded: 0,
        totalWithdrawn: 0,
      },
    });
  }
});

// Get G2 transactions
router.get('/transactions', async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;

    const result = await pool.query(
      `SELECT * FROM g2_transactions 
       ORDER BY created_at DESC 
       LIMIT $1 OFFSET $2`,
      [parseInt(limit), offset]
    );

    res.json({ transactions: result.rows });
  } catch (error) {
    console.error('Get G2 transactions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Fund G2 account
router.post('/fund', async (req, res) => {
  try {
    const { amount, description } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Valid amount required' });
    }

    // Get current account balance
    const accountResult = await pool.query(
      `SELECT * FROM g2_accounts 
       ORDER BY created_at DESC 
       LIMIT 1`
    );

    let accountId;
    let balanceBefore = 0;

    if (accountResult.rows.length === 0) {
      // Create account if it doesn't exist
      const newAccount = await pool.query(
        `INSERT INTO g2_accounts 
         (account_number, account_name, bank_name, currency, balance) 
         VALUES ($1, $2, $3, $4, $5) 
         RETURNING id, balance`,
        ['G2-001', 'G2 Central Bank Account', 'Central Bank', 'RWF', 0]
      );
      accountId = newAccount.rows[0].id;
    } else {
      accountId = accountResult.rows[0].id;
      balanceBefore = parseFloat(accountResult.rows[0].balance || 0);
    }

    const balanceAfter = balanceBefore + parseFloat(amount);

    // Update account balance
    await pool.query(
      `UPDATE g2_accounts SET balance = $1, updated_at = NOW() WHERE id = $2`,
      [balanceAfter, accountId]
    );

    // Create transaction record
    const transactionResult = await pool.query(
      `INSERT INTO g2_transactions 
       (account_id, transaction_type, amount, balance_before, balance_after, description) 
       VALUES ($1, $2, $3, $4, $5, $6) 
       RETURNING *`,
      [accountId, 'credit', amount, balanceBefore, balanceAfter, description || 'Fund transfer from Central Bank']
    );

    res.json({ 
      transaction: transactionResult.rows[0],
      message: 'Account funded successfully' 
    });
  } catch (error) {
    console.error('Fund G2 account error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create G2 account
router.post('/create', async (req, res) => {
  try {
    const { account_number, account_name, bank_name, currency } = req.body;

    const result = await pool.query(
      `INSERT INTO g2_accounts 
       (account_number, account_name, bank_name, currency, balance) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING *`,
      [account_number, account_name, bank_name, currency || 'RWF', 0]
    );

    res.json({ account: result.rows[0] });
  } catch (error) {
    console.error('Create G2 account error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

