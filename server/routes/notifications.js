import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requirePermission, logAudit } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticateToken);

// Get all notifications
router.get('/', requirePermission('VIEW_NOTIFICATIONS'), async (req, res) => {
  try {
    const { page = 1, limit = 50, status, type, recipient_id } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT n.*, 
       nt.name as template_name,
       u.email as recipient_email,
       u.first_name, u.last_name
      FROM notifications n
      LEFT JOIN notification_templates nt ON n.template_id = nt.id
      LEFT JOIN users u ON n.recipient_id = u.id
      WHERE 1=1
    `;
    const params = [];
    let paramCount = 0;

    if (status) {
      paramCount++;
      query += ` AND n.status = $${paramCount}`;
      params.push(status);
    }

    if (type) {
      paramCount++;
      query += ` AND n.type = $${paramCount}`;
      params.push(type);
    }

    if (recipient_id) {
      paramCount++;
      query += ` AND n.recipient_id = $${paramCount}`;
      params.push(recipient_id);
    }

    query += ` ORDER BY n.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    params.push(parseInt(limit), offset);

    const result = await pool.query(query, params);

    // Get total count
    const countQuery = query.replace(/SELECT.*FROM/, 'SELECT COUNT(*) as total FROM').split('ORDER BY')[0];
    const countResult = await pool.query(countQuery, params.slice(0, -2));
    const total = parseInt(countResult.rows[0]?.total || 0);

    res.json({
      notifications: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Send notification
router.post('/send', requirePermission('SEND_NOTIFICATIONS'), async (req, res) => {
  try {
    const { template_id, recipient_ids, recipient_emails, recipient_phones, type, subject, body, metadata } = req.body;

    if (!type || !body) {
      return res.status(400).json({ error: 'Type and body are required' });
    }

    const notifications = [];

    // Send to user IDs
    if (recipient_ids && recipient_ids.length > 0) {
      for (const userId of recipient_ids) {
        const userResult = await pool.query(
          'SELECT email, phone FROM users WHERE id = $1',
          [userId]
        );
        if (userResult.rows.length > 0) {
          const user = userResult.rows[0];
          const notifResult = await pool.query(
            `INSERT INTO notifications 
             (template_id, recipient_id, recipient_email, recipient_phone, type, subject, body, metadata, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING *`,
            [template_id || null, userId, user.email, user.phone, type, subject, body, 
             metadata ? JSON.stringify(metadata) : null, req.user.id]
          );
          notifications.push(notifResult.rows[0]);
        }
      }
    }

    // Send to emails
    if (recipient_emails && recipient_emails.length > 0) {
      for (const email of recipient_emails) {
        const notifResult = await pool.query(
          `INSERT INTO notifications 
           (template_id, recipient_email, type, subject, body, metadata, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [template_id || null, email, type, subject, body, 
           metadata ? JSON.stringify(metadata) : null, req.user.id]
        );
        notifications.push(notifResult.rows[0]);
      }
    }

    // Send to phones
    if (recipient_phones && recipient_phones.length > 0) {
      for (const phone of recipient_phones) {
        const notifResult = await pool.query(
          `INSERT INTO notifications 
           (template_id, recipient_phone, type, subject, body, metadata, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [template_id || null, phone, type, subject, body, 
           metadata ? JSON.stringify(metadata) : null, req.user.id]
        );
        notifications.push(notifResult.rows[0]);
      }
    }

    await logAudit(req.user.id, 'SEND_NOTIFICATIONS', 'notifications', null, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      requestData: { count: notifications.length }
    });

    res.status(201).json({ 
      message: `${notifications.length} notification(s) created`,
      notifications 
    });
  } catch (error) {
    console.error('Send notification error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get notification templates
router.get('/templates', requirePermission('VIEW_NOTIFICATIONS'), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM notification_templates WHERE is_active = true ORDER BY name'
    );
    res.json({ templates: result.rows });
  } catch (error) {
    console.error('Get templates error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create notification template
router.post('/templates', requirePermission('MANAGE_TEMPLATES'), async (req, res) => {
  try {
    const { name, type, subject, body, variables } = req.body;

    if (!name || !type || !body) {
      return res.status(400).json({ error: 'Name, type, and body are required' });
    }

    const result = await pool.query(
      `INSERT INTO notification_templates (name, type, subject, body, variables, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [name, type, subject, body, variables ? JSON.stringify(variables) : null, req.user.id]
    );

    await logAudit(req.user.id, 'CREATE_TEMPLATE', 'notification_templates', result.rows[0].id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(201).json({ template: result.rows[0] });
  } catch (error) {
    console.error('Create template error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update notification template
router.put('/templates/:id', requirePermission('MANAGE_TEMPLATES'), async (req, res) => {
  try {
    const { name, type, subject, body, variables, is_active } = req.body;

    const result = await pool.query(
      `UPDATE notification_templates
       SET name = COALESCE($1, name),
           type = COALESCE($2, type),
           subject = COALESCE($3, subject),
           body = COALESCE($4, body),
           variables = COALESCE($5, variables),
           is_active = COALESCE($6, is_active),
           updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [name, type, subject, body, variables ? JSON.stringify(variables) : null, is_active, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Template not found' });
    }

    await logAudit(req.user.id, 'UPDATE_TEMPLATE', 'notification_templates', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ template: result.rows[0] });
  } catch (error) {
    console.error('Update template error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete notification
router.delete('/:id', requirePermission('DELETE_NOTIFICATIONS'), async (req, res) => {
  try {
    await pool.query('DELETE FROM notifications WHERE id = $1', [req.params.id]);
    
    await logAudit(req.user.id, 'DELETE_NOTIFICATION', 'notifications', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ message: 'Notification deleted successfully' });
  } catch (error) {
    console.error('Delete notification error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

