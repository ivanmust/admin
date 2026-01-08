import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requirePermission, logAudit } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticateToken);

// Get all content
router.get('/', requirePermission('VIEW_CONTENT'), async (req, res) => {
  try {
    const { page = 1, limit = 50, type, status, search } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT c.*, 
       u1.email as creator_email,
       u2.email as approver_email
      FROM content c
      LEFT JOIN users u1 ON c.created_by = u1.id
      LEFT JOIN users u2 ON c.approved_by = u2.id
      WHERE 1=1
    `;
    const params = [];
    let paramCount = 0;

    if (type) {
      paramCount++;
      query += ` AND c.type = $${paramCount}`;
      params.push(type);
    }

    if (status) {
      paramCount++;
      query += ` AND c.status = $${paramCount}`;
      params.push(status);
    }

    if (search) {
      paramCount++;
      query += ` AND (c.title ILIKE $${paramCount} OR c.content ILIKE $${paramCount})`;
      params.push(`%${search}%`);
    }

    query += ` ORDER BY c.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    params.push(parseInt(limit), offset);

    const result = await pool.query(query, params);

    // Get total count
    const countQuery = query.replace(/SELECT.*FROM/, 'SELECT COUNT(*) as total FROM').split('ORDER BY')[0];
    const countResult = await pool.query(countQuery, params.slice(0, -2));
    const total = parseInt(countResult.rows[0]?.total || 0);

    res.json({
      content: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get content error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get content by ID
router.get('/:id', requirePermission('VIEW_CONTENT'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, 
       u1.email as creator_email,
       u2.email as approver_email
      FROM content c
      LEFT JOIN users u1 ON c.created_by = u1.id
      LEFT JOIN users u2 ON c.approved_by = u2.id
      WHERE c.id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Content not found' });
    }

    res.json({ content: result.rows[0] });
  } catch (error) {
    console.error('Get content error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create content
router.post('/', requirePermission('CREATE_CONTENT'), async (req, res) => {
  try {
    const { title, type, content, file_path, file_type, file_size, metadata } = req.body;

    if (!title || !type) {
      return res.status(400).json({ error: 'Title and type are required' });
    }

    const result = await pool.query(
      `INSERT INTO content 
       (title, type, content, file_path, file_type, file_size, metadata, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft', $8)
       RETURNING *`,
      [
        title,
        type,
        content,
        file_path,
        file_type,
        file_size,
        metadata ? JSON.stringify(metadata) : null,
        req.user.id
      ]
    );

    await logAudit(req.user.id, 'CREATE_CONTENT', 'content', result.rows[0].id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      requestData: { title, type }
    });

    res.status(201).json({ content: result.rows[0] });
  } catch (error) {
    console.error('Create content error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update content
router.put('/:id', requirePermission('UPDATE_CONTENT'), async (req, res) => {
  try {
    const { title, type, content, file_path, file_type, file_size, metadata, status } = req.body;

    const result = await pool.query(
      `UPDATE content
       SET title = COALESCE($1, title),
           type = COALESCE($2, type),
           content = COALESCE($3, content),
           file_path = COALESCE($4, file_path),
           file_type = COALESCE($5, file_type),
           file_size = COALESCE($6, file_size),
           metadata = COALESCE($7, metadata),
           status = COALESCE($8, status),
           updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
      [
        title,
        type,
        content,
        file_path,
        file_type,
        file_size,
        metadata ? JSON.stringify(metadata) : null,
        status,
        req.params.id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Content not found' });
    }

    await logAudit(req.user.id, 'UPDATE_CONTENT', 'content', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ content: result.rows[0] });
  } catch (error) {
    console.error('Update content error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete content
router.delete('/:id', requirePermission('DELETE_CONTENT'), async (req, res) => {
  try {
    await pool.query('DELETE FROM content WHERE id = $1', [req.params.id]);

    await logAudit(req.user.id, 'DELETE_CONTENT', 'content', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ message: 'Content deleted successfully' });
  } catch (error) {
    console.error('Delete content error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Approve content
router.post('/:id/approve', requirePermission('APPROVE_CONTENT'), async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE content
       SET status = 'approved',
           approved_by = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [req.user.id, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Content not found' });
    }

    await logAudit(req.user.id, 'APPROVE_CONTENT', 'content', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ content: result.rows[0] });
  } catch (error) {
    console.error('Approve content error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Publish content
router.post('/:id/publish', requirePermission('PUBLISH_CONTENT'), async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE content
       SET status = 'published',
           published_at = NOW(),
           updated_at = NOW()
       WHERE id = $1 AND status = 'approved'
       RETURNING *`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Content not found or not approved' });
    }

    await logAudit(req.user.id, 'PUBLISH_CONTENT', 'content', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ content: result.rows[0] });
  } catch (error) {
    console.error('Publish content error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

