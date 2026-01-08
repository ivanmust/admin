import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../middleware/auth.js';
import { requirePermission, logAudit } from '../middleware/rbac.js';

const router = express.Router();

router.use(authenticateToken);

// Get all roles
router.get('/', requirePermission('VIEW_ROLES'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*, 
       COUNT(DISTINCT ur.user_id) as user_count,
       COUNT(DISTINCT rp.permission_id) as permission_count
       FROM roles r
       LEFT JOIN user_roles ur ON r.id = ur.role_id
       LEFT JOIN role_permissions rp ON r.id = rp.role_id
       GROUP BY r.id
       ORDER BY r.name`
    );
    res.json({ roles: result.rows });
  } catch (error) {
    console.error('Get roles error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get role by ID with permissions
router.get('/:id', requirePermission('VIEW_ROLES'), async (req, res) => {
  try {
    const roleResult = await pool.query('SELECT * FROM roles WHERE id = $1', [req.params.id]);
    if (roleResult.rows.length === 0) {
      return res.status(404).json({ error: 'Role not found' });
    }

    const permissionsResult = await pool.query(
      `SELECT p.* FROM permissions p
       JOIN role_permissions rp ON p.id = rp.permission_id
       WHERE rp.role_id = $1
       ORDER BY p.resource, p.action`,
      [req.params.id]
    );

    res.json({
      role: roleResult.rows[0],
      permissions: permissionsResult.rows
    });
  } catch (error) {
    console.error('Get role error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create role
router.post('/', requirePermission('CREATE_ROLE'), async (req, res) => {
  try {
    const { name, description, permission_ids } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Role name is required' });
    }

    const roleResult = await pool.query(
      `INSERT INTO roles (name, description) 
       VALUES ($1, $2) 
       RETURNING *`,
      [name, description]
    );

    const role = roleResult.rows[0];

    // Add permissions if provided
    if (permission_ids && permission_ids.length > 0) {
      for (const permId of permission_ids) {
        await pool.query(
          'INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2)',
          [role.id, permId]
        );
      }
    }

    await logAudit(req.user.id, 'CREATE_ROLE', 'roles', role.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      requestData: req.body
    });

    res.status(201).json({ role });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Role name already exists' });
    }
    console.error('Create role error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update role
router.put('/:id', requirePermission('UPDATE_ROLE'), async (req, res) => {
  try {
    const { name, description, permission_ids } = req.body;

    const roleResult = await pool.query(
      `UPDATE roles 
       SET name = COALESCE($1, name),
           description = COALESCE($2, description),
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [name, description, req.params.id]
    );

    if (roleResult.rows.length === 0) {
      return res.status(404).json({ error: 'Role not found' });
    }

    // Update permissions if provided
    if (permission_ids !== undefined) {
      // Remove all existing permissions
      await pool.query('DELETE FROM role_permissions WHERE role_id = $1', [req.params.id]);
      
      // Add new permissions
      if (permission_ids.length > 0) {
        for (const permId of permission_ids) {
          await pool.query(
            'INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2)',
            [req.params.id, permId]
          );
        }
      }
    }

    await logAudit(req.user.id, 'UPDATE_ROLE', 'roles', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      requestData: req.body
    });

    res.json({ role: roleResult.rows[0] });
  } catch (error) {
    console.error('Update role error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete role
router.delete('/:id', requirePermission('DELETE_ROLE'), async (req, res) => {
  try {
    const roleResult = await pool.query('SELECT * FROM roles WHERE id = $1', [req.params.id]);
    if (roleResult.rows.length === 0) {
      return res.status(404).json({ error: 'Role not found' });
    }

    if (roleResult.rows[0].is_system_role) {
      return res.status(400).json({ error: 'Cannot delete system role' });
    }

    await pool.query('DELETE FROM roles WHERE id = $1', [req.params.id]);

    await logAudit(req.user.id, 'DELETE_ROLE', 'roles', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ message: 'Role deleted successfully' });
  } catch (error) {
    console.error('Delete role error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all permissions
router.get('/permissions/all', requirePermission('VIEW_ROLES'), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM permissions ORDER BY resource, action'
    );
    res.json({ permissions: result.rows });
  } catch (error) {
    console.error('Get permissions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

