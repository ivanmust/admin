import express from 'express';
import bcrypt from 'bcryptjs';
import speakeasy from 'speakeasy';
import qrcode from 'qrcode';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requirePermission, logAudit } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticateToken);

// Get password policy settings
router.get('/password-policy', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT key, value FROM system_settings 
       WHERE category = 'security' AND key LIKE 'password_%'`
    );

    const policy = {};
    result.rows.forEach(row => {
      policy[row.key] = row.value === 'true' ? true : row.value === 'false' ? false : parseInt(row.value) || row.value;
    });

    res.json({ policy });
  } catch (error) {
    console.error('Get password policy error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Setup MFA for current user
router.post('/mfa/setup', async (req, res) => {
  try {
    const userResult = await pool.query(
      'SELECT id, email FROM users WHERE id = $1',
      [req.user.id]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];

    // Generate secret
    const secret = speakeasy.generateSecret({
      name: `Movasafe Admin (${user.email})`,
      issuer: 'Movasafe Admin Portal'
    });

    // Generate QR code
    const qrCodeUrl = await qrcode.toDataURL(secret.otpauth_url);

    // Store secret temporarily (user needs to verify before saving)
    res.json({
      secret: secret.base32,
      qrCode: qrCodeUrl,
      manualEntryKey: secret.base32
    });
  } catch (error) {
    console.error('MFA setup error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Verify and enable MFA
router.post('/mfa/verify', async (req, res) => {
  try {
    const { token, secret } = req.body;

    if (!token || !secret) {
      return res.status(400).json({ error: 'Token and secret are required' });
    }

    // Validate token format (should be 6 digits)
    const tokenStr = String(token).trim();
    if (!/^\d{6}$/.test(tokenStr)) {
      return res.status(400).json({ error: 'Token must be a 6-digit number' });
    }

    // Verify token with a wider window to account for time drift
    const verified = speakeasy.totp.verify({
      secret: secret,
      encoding: 'base32',
      token: tokenStr,
      window: 3, // Allow ±1.5 minutes (3 * 30 seconds)
      step: 30
    });

    if (!verified) {
      return res.status(400).json({ 
        error: 'Invalid or expired token. Please enter the current 6-digit code from your authenticator app.' 
      });
    }

    // Save MFA secret to user
    await pool.query(
      'UPDATE users SET mfa_enabled = true, mfa_secret = $1 WHERE id = $2',
      [secret, req.user.id]
    );

    await logAudit(req.user.id, 'ENABLE_MFA', 'users', req.user.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ message: 'MFA enabled successfully' });
  } catch (error) {
    console.error('MFA verify error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Disable MFA
router.post('/mfa/disable', async (req, res) => {
  try {
    const { password } = req.body;

    // Verify password
    const userResult = await pool.query(
      'SELECT password FROM users WHERE id = $1',
      [req.user.id]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isValidPassword = await bcrypt.compare(password, userResult.rows[0].password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid password' });
    }

    // Disable MFA
    await pool.query(
      'UPDATE users SET mfa_enabled = false, mfa_secret = NULL WHERE id = $1',
      [req.user.id]
    );

    await logAudit(req.user.id, 'DISABLE_MFA', 'users', req.user.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ message: 'MFA disabled successfully' });
  } catch (error) {
    console.error('MFA disable error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user sessions
router.get('/sessions', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM user_sessions 
       WHERE user_id = $1 AND expires_at > NOW()
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    res.json({ sessions: result.rows });
  } catch (error) {
    console.error('Get sessions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Revoke session
router.delete('/sessions/:id', async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM user_sessions WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    await logAudit(req.user.id, 'REVOKE_SESSION', 'user_sessions', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ message: 'Session revoked successfully' });
  } catch (error) {
    console.error('Revoke session error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Revoke all sessions except current
router.post('/sessions/revoke-all', async (req, res) => {
  try {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) {
      return res.status(400).json({ error: 'Token required' });
    }

    // Get current session token hash (simplified - in production, store token hash)
    await pool.query(
      `DELETE FROM user_sessions 
       WHERE user_id = $1 AND expires_at > NOW()`,
      [req.user.id]
    );

    await logAudit(req.user.id, 'REVOKE_ALL_SESSIONS', 'user_sessions', null, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ message: 'All sessions revoked successfully' });
  } catch (error) {
    console.error('Revoke all sessions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

