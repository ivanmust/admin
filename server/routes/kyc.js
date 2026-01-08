import express from 'express';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// Apply authentication and admin check to all routes
router.use(authenticateToken);
router.use(requireAdmin);

// Get pending KYC requests
router.get('/pending', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email, first_name, last_name, phone, kyc_status, 
       created_at, updated_at 
       FROM users 
       WHERE kyc_status = 'pending'
       ORDER BY created_at DESC`
    );
    res.json({ kyc_requests: result.rows });
  } catch (error) {
    console.error('Get pending KYC error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Approve KYC
router.post('/approve/:userId', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE users 
       SET kyc_status = 'approved', updated_at = NOW() 
       WHERE id = $1 
       RETURNING id, email, first_name, last_name, kyc_status`,
      [req.params.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user: result.rows[0], message: 'KYC approved successfully' });
  } catch (error) {
    console.error('Approve KYC error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Reject KYC
router.post('/reject/:userId', async (req, res) => {
  try {
    const { reason } = req.body;
    
    const result = await pool.query(
      `UPDATE users 
       SET kyc_status = 'rejected', updated_at = NOW() 
       WHERE id = $1 
       RETURNING id, email, first_name, last_name, kyc_status`,
      [req.params.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ 
      user: result.rows[0], 
      reason: reason || 'No reason provided',
      message: 'KYC rejected' 
    });
  } catch (error) {
    console.error('Reject KYC error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

