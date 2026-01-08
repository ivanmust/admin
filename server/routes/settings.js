import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requirePermission, logAudit } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticateToken);

// Get all settings
router.get('/', requirePermission('VIEW_SYSTEM_SETTINGS'), async (req, res) => {
  try {
    const { category } = req.query;
    let query = 'SELECT * FROM system_settings WHERE 1=1';
    const params = [];

    if (category) {
      query += ' AND category = $1';
      params.push(category);
    }

    query += ' ORDER BY category, key';

    const result = await pool.query(query, params);
    res.json({ settings: result.rows });
  } catch (error) {
    console.error('Get settings error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get setting by key
router.get('/:key', requirePermission('VIEW_SYSTEM_SETTINGS'), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM system_settings WHERE key = $1',
      [req.params.key]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Setting not found' });
    }

    res.json({ setting: result.rows[0] });
  } catch (error) {
    console.error('Get setting error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create or update setting
router.put('/:key', requirePermission('MANAGE_SYSTEM_SETTINGS'), async (req, res) => {
  try {
    const { value, type, category, description, is_encrypted } = req.body;

    const existingResult = await pool.query(
      'SELECT * FROM system_settings WHERE key = $1',
      [req.params.key]
    );

    let setting;
    if (existingResult.rows.length > 0) {
      // Update existing
      const result = await pool.query(
        `UPDATE system_settings
         SET value = COALESCE($1, value),
             type = COALESCE($2, type),
             category = COALESCE($3, category),
             description = COALESCE($4, description),
             is_encrypted = COALESCE($5, is_encrypted),
             updated_at = NOW(),
             updated_by = $6
         WHERE key = $7
         RETURNING *`,
        [value, type, category, description, is_encrypted, req.user.id, req.params.key]
      );
      setting = result.rows[0];
    } else {
      // Create new
      const result = await pool.query(
        `INSERT INTO system_settings (key, value, type, category, description, is_encrypted, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [req.params.key, value, type || 'string', category, description, is_encrypted || false, req.user.id]
      );
      setting = result.rows[0];
    }

    await logAudit(req.user.id, 'UPDATE_SETTING', 'system_settings', setting.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      requestData: { key: req.params.key }
    });

    res.json({ setting });
  } catch (error) {
    console.error('Update setting error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete setting
router.delete('/:key', requirePermission('MANAGE_SYSTEM_SETTINGS'), async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM system_settings WHERE key = $1 RETURNING *',
      [req.params.key]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Setting not found' });
    }

    await logAudit(req.user.id, 'DELETE_SETTING', 'system_settings', result.rows[0].id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ message: 'Setting deleted successfully' });
  } catch (error) {
    console.error('Delete setting error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Initialize default settings
router.post('/initialize', requirePermission('MANAGE_SYSTEM_SETTINGS'), async (req, res) => {
  try {
    const defaultSettings = [
      { key: 'app_name', value: 'Movasafe Admin Portal', type: 'string', category: 'general' },
      { key: 'app_timezone', value: 'Africa/Kigali', type: 'string', category: 'general' },
      { key: 'app_locale', value: 'en', type: 'string', category: 'general' },
      { key: 'password_min_length', value: '8', type: 'number', category: 'security' },
      { key: 'password_require_uppercase', value: 'true', type: 'boolean', category: 'security' },
      { key: 'password_require_lowercase', value: 'true', type: 'boolean', category: 'security' },
      { key: 'password_require_numbers', value: 'true', type: 'boolean', category: 'security' },
      { key: 'password_require_symbols', value: 'false', type: 'boolean', category: 'security' },
      { key: 'session_timeout_minutes', value: '30', type: 'number', category: 'security' },
      { key: 'mfa_required', value: 'false', type: 'boolean', category: 'security' },
      { key: 'max_login_attempts', value: '5', type: 'number', category: 'security' },
      { key: 'lockout_duration_minutes', value: '30', type: 'number', category: 'security' },
      { key: 'maintenance_mode', value: 'false', type: 'boolean', category: 'system' },
    ];

    for (const setting of defaultSettings) {
      await pool.query(
        `INSERT INTO system_settings (key, value, type, category, updated_by)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (key) DO NOTHING`,
        [setting.key, setting.value, setting.type, setting.category, req.user.id]
      );
    }

    res.json({ message: 'Default settings initialized' });
  } catch (error) {
    console.error('Initialize settings error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

