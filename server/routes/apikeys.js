import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requirePermission, logAudit } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticateToken);

// Generate API key
function generateApiKey() {
  const prefix = 'ms_'; // Movasafe prefix
  const randomBytes = crypto.randomBytes(32);
  const key = prefix + randomBytes.toString('base64url');
  return key;
}

// Get all API keys
router.get('/', requirePermission('CAN_VIEW_API_KEY'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, key_prefix, user_id, permissions, is_active, 
       last_used_at, expires_at, created_at, created_by
       FROM api_keys
       WHERE user_id = $1 OR created_by = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ api_keys: result.rows });
  } catch (error) {
    console.error('Get API keys error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create API key
router.post('/', requirePermission('CAN_CREATE_API_KEY'), async (req, res) => {
  try {
    const { name, permissions, expires_in_days } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'API key name is required' });
    }

    const apiKey = generateApiKey();
    const keyHash = await bcrypt.hash(apiKey, 10);
    const keyPrefix = apiKey.substring(0, 12); // First 12 chars for identification

    let expiresAt = null;
    if (expires_in_days) {
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + parseInt(expires_in_days));
    }

    const result = await pool.query(
      `INSERT INTO api_keys 
       (name, key_hash, key_prefix, user_id, permissions, expires_at, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, key_prefix, user_id, permissions, is_active, expires_at, created_at`,
      [
        name,
        keyHash,
        keyPrefix,
        req.body.user_id || req.user.id,
        permissions ? JSON.stringify(permissions) : null,
        expiresAt,
        req.user.id
      ]
    );

    await logAudit(req.user.id, 'CREATE_API_KEY', 'api_keys', result.rows[0].id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    // Return the full key only once (for display)
    res.status(201).json({
      api_key: {
        ...result.rows[0],
        key: apiKey // Only returned on creation
      },
      warning: 'Store this key securely. It will not be shown again.'
    });
  } catch (error) {
    console.error('Create API key error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete API key
router.delete('/:id', requirePermission('CAN_DELETE_API_KEY'), async (req, res) => {
  try {
    // Check ownership
    const keyResult = await pool.query(
      'SELECT id, user_id, created_by FROM api_keys WHERE id = $1',
      [req.params.id]
    );

    if (keyResult.rows.length === 0) {
      return res.status(404).json({ error: 'API key not found' });
    }

    const apiKey = keyResult.rows[0];
    if (apiKey.user_id !== req.user.id && apiKey.created_by !== req.user.id) {
      // Check if user has permission to delete other users' keys
      const hasPermission = await requirePermission('CAN_DELETE_API_KEY');
      if (!hasPermission) {
        return res.status(403).json({ error: 'Not authorized to delete this API key' });
      }
    }

    await pool.query('DELETE FROM api_keys WHERE id = $1', [req.params.id]);

    await logAudit(req.user.id, 'DELETE_API_KEY', 'api_keys', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ message: 'API key deleted successfully' });
  } catch (error) {
    console.error('Delete API key error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Revoke API key (soft delete)
router.post('/:id/revoke', requirePermission('CAN_DELETE_API_KEY'), async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE api_keys 
       SET is_active = false 
       WHERE id = $1 
       RETURNING *`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'API key not found' });
    }

    await logAudit(req.user.id, 'REVOKE_API_KEY', 'api_keys', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ message: 'API key revoked successfully', api_key: result.rows[0] });
  } catch (error) {
    console.error('Revoke API key error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

