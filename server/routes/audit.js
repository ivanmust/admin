import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requirePermission } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticateToken);
router.use(requirePermission('VIEW_LOGS'));

// Get audit logs with filtering
router.get('/', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 50, 
      user_id, 
      action, 
      resource_type, 
      status,
      start_date,
      end_date,
      search
    } = req.query;

    const offset = (page - 1) * limit;
    let query = 'SELECT * FROM audit_logs WHERE 1=1';
    const params = [];
    let paramCount = 0;

    if (user_id) {
      paramCount++;
      query += ` AND user_id = $${paramCount}`;
      params.push(user_id);
    }

    if (action) {
      paramCount++;
      query += ` AND action = $${paramCount}`;
      params.push(action);
    }

    if (resource_type) {
      paramCount++;
      query += ` AND resource_type = $${paramCount}`;
      params.push(resource_type);
    }

    if (status) {
      paramCount++;
      query += ` AND status = $${paramCount}`;
      params.push(status);
    }

    if (start_date) {
      paramCount++;
      query += ` AND created_at >= $${paramCount}`;
      params.push(start_date);
    }

    if (end_date) {
      paramCount++;
      query += ` AND created_at <= $${paramCount}`;
      params.push(end_date);
    }

    if (search) {
      paramCount++;
      query += ` AND (action ILIKE $${paramCount} OR resource_type ILIKE $${paramCount} OR error_message ILIKE $${paramCount})`;
      params.push(`%${search}%`);
    }

    // Get total count
    const countQuery = query.replace('SELECT *', 'SELECT COUNT(*) as total');
    const countResult = await pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].total);

    // Add pagination and ordering
    paramCount++;
    query += ` ORDER BY created_at DESC LIMIT $${paramCount}`;
    params.push(parseInt(limit));
    
    paramCount++;
    query += ` OFFSET $${paramCount}`;
    params.push(offset);

    const result = await pool.query(query, params);

    // Join with users to get user info
    const logsWithUsers = await Promise.all(
      result.rows.map(async (log) => {
        if (log.user_id) {
          const userResult = await pool.query(
            'SELECT id, email, first_name, last_name FROM users WHERE id = $1',
            [log.user_id]
          );
          return {
            ...log,
            user: userResult.rows[0] || null
          };
        }
        return { ...log, user: null };
      })
    );

    res.json({
      logs: logsWithUsers,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get audit logs error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get audit log by ID
router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM audit_logs WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Audit log not found' });
    }

    const log = result.rows[0];
    
    // Get user info if exists
    if (log.user_id) {
      const userResult = await pool.query(
        'SELECT id, email, first_name, last_name FROM users WHERE id = $1',
        [log.user_id]
      );
      log.user = userResult.rows[0] || null;
    }

    res.json({ log });
  } catch (error) {
    console.error('Get audit log error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Export audit logs
router.get('/export/csv', requirePermission('EXPORT_LOGS'), async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    let query = `
      SELECT 
        al.id,
        al.created_at,
        u.email as user_email,
        al.action,
        al.resource_type,
        al.resource_id,
        al.status,
        al.ip_address,
        al.duration_ms
      FROM audit_logs al
      LEFT JOIN users u ON al.user_id = u.id
      WHERE 1=1
    `;
    const params = [];
    let paramCount = 0;

    if (start_date) {
      paramCount++;
      query += ` AND al.created_at >= $${paramCount}`;
      params.push(start_date);
    }

    if (end_date) {
      paramCount++;
      query += ` AND al.created_at <= $${paramCount}`;
      params.push(end_date);
    }

    query += ' ORDER BY al.created_at DESC LIMIT 10000';

    const result = await pool.query(query, params);

    // Convert to CSV
    const headers = ['ID', 'Timestamp', 'User', 'Action', 'Resource Type', 'Resource ID', 'Status', 'IP Address', 'Duration (ms)'];
    const rows = result.rows.map(log => [
      log.id,
      log.created_at,
      log.user_email || 'System',
      log.action,
      log.resource_type || '',
      log.resource_id || '',
      log.status,
      log.ip_address || '',
      log.duration_ms || ''
    ]);

    const csv = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=audit_logs.csv');
    res.send(csv);
  } catch (error) {
    console.error('Export audit logs error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

