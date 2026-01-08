import express from 'express';
import bcrypt from 'bcryptjs';
import pool from '../db.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import { requirePermission, logAudit, getUserRoles, getUserPermissions } from '../middleware/rbac.js';

const router = express.Router();

// Apply authentication and admin check to all routes
router.use(authenticateToken);
router.use(requireAdmin);

// Get all users with enhanced data
router.get('/users', requirePermission('VIEW_USERS'), async (req, res) => {
  try {
    const { page = 1, limit = 50, role, status, search } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT u.id, u.email, u.first_name, u.last_name, u.phone, u.role,
       u.kyc_status, u.account_status, u.last_login, u.created_at, u.updated_at,
       (SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE user_id = u.id AND transaction_type = 'credit') as balance
      FROM users u
      WHERE 1=1
    `;
    const params = [];
    let paramCount = 0;

    if (role) {
      paramCount++;
      query += ` AND u.role = $${paramCount}`;
      params.push(role);
    }

    if (status) {
      paramCount++;
      query += ` AND u.account_status = $${paramCount}`;
      params.push(status);
    }

    if (search) {
      paramCount++;
      query += ` AND (u.email ILIKE $${paramCount} OR u.first_name ILIKE $${paramCount} OR u.last_name ILIKE $${paramCount} OR u.phone ILIKE $${paramCount})`;
      params.push(`%${search}%`);
    }

    // Get total count
    const countQuery = query.replace(/SELECT.*FROM/, 'SELECT COUNT(*) as total FROM').split('ORDER BY')[0];
    const countResult = await pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0]?.total || 0);

    query += ` ORDER BY u.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    params.push(parseInt(limit), offset);

    const result = await pool.query(query, params);

    // Get roles for each user
    const usersWithRoles = await Promise.all(
      result.rows.map(async (user) => {
        const roles = await getUserRoles(user.id);
        return { ...user, roles };
      })
    );

    res.json({
      users: usersWithRoles,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user by ID with full details
router.get('/users/:id', requirePermission('VIEW_USERS'), async (req, res) => {
  try {
    const userResult = await pool.query(
      `SELECT id, email, first_name, last_name, phone, role,
       kyc_status, account_status, last_login, mfa_enabled,
       created_at, updated_at
       FROM users 
       WHERE id = $1`,
      [req.params.id]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];

    // Get user roles
    const roles = await getUserRoles(user.id);
    
    // Get user permissions
    const permissions = await getUserPermissions(user.id);

    // Get transaction summary
    const txResult = await pool.query(
      `SELECT 
        COUNT(*) as total_transactions,
        COALESCE(SUM(CASE WHEN transaction_type = 'credit' THEN amount ELSE 0 END), 0) as total_credit,
        COALESCE(SUM(CASE WHEN transaction_type = 'debit' THEN amount ELSE 0 END), 0) as total_debit
       FROM transactions
       WHERE user_id = $1`,
      [user.id]
    );

    res.json({
      user: {
        ...user,
        roles,
        permissions,
        transaction_summary: txResult.rows[0]
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create user
router.post('/users', requirePermission('CREATE_USER'), async (req, res) => {
  try {
    const { email, password, first_name, last_name, phone, role, role_ids } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Check if user exists
    const existingUser = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const userResult = await pool.query(
      `INSERT INTO users (email, password, first_name, last_name, phone, role, account_status)
       VALUES ($1, $2, $3, $4, $5, $6, 'active')
       RETURNING id, email, first_name, last_name, phone, role, account_status, created_at`,
      [email, hashedPassword, first_name, last_name, phone, role || 'Wallet Client']
    );

    const user = userResult.rows[0];

    // Assign roles if provided
    if (role_ids && role_ids.length > 0) {
      for (const roleId of role_ids) {
        await pool.query(
          'INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES ($1, $2, $3)',
          [user.id, roleId, req.user.id]
        );
      }
    }

    await logAudit(req.user.id, 'CREATE_USER', 'users', user.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      requestData: { email, role }
    });

    res.status(201).json({ user });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user
router.put('/users/:id', requirePermission('UPDATE_USER'), async (req, res) => {
  try {
    const { first_name, last_name, phone, role, kyc_status, account_status, role_ids } = req.body;
    
    const result = await pool.query(
      `UPDATE users 
       SET first_name = COALESCE($1, first_name),
           last_name = COALESCE($2, last_name),
           phone = COALESCE($3, phone),
           role = COALESCE($4, role),
           kyc_status = COALESCE($5, kyc_status),
           account_status = COALESCE($6, account_status),
           updated_at = NOW()
       WHERE id = $7
       RETURNING id, email, first_name, last_name, phone, role, kyc_status, account_status`,
      [first_name, last_name, phone, role, kyc_status, account_status, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update roles if provided
    if (role_ids !== undefined) {
      // Remove all existing roles
      await pool.query('DELETE FROM user_roles WHERE user_id = $1', [req.params.id]);
      
      // Add new roles
      if (role_ids.length > 0) {
        for (const roleId of role_ids) {
          await pool.query(
            'INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES ($1, $2, $3)',
            [req.params.id, roleId, req.user.id]
          );
        }
      }
    }

    await logAudit(req.user.id, 'UPDATE_USER', 'users', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      requestData: req.body
    });

    res.json({ user: result.rows[0] });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Suspend user
router.post('/users/:id/suspend', requirePermission('SUSPEND_USER'), async (req, res) => {
  try {
    const { reason, duration_days } = req.body;
    
    const result = await pool.query(
      `UPDATE users 
       SET account_status = 'suspended', updated_at = NOW() 
       WHERE id = $1 
       RETURNING id, email, account_status`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    await logAudit(req.user.id, 'SUSPEND_USER', 'users', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      requestData: { reason, duration_days }
    });

    res.json({ user: result.rows[0] });
  } catch (error) {
    console.error('Suspend user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Activate user
router.post('/users/:id/activate', requirePermission('UPDATE_USER'), async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE users 
       SET account_status = 'active', updated_at = NOW() 
       WHERE id = $1 
       RETURNING id, email, account_status`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    await logAudit(req.user.id, 'ACTIVATE_USER', 'users', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ user: result.rows[0] });
  } catch (error) {
    console.error('Activate user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete user (soft delete)
router.delete('/users/:id', requirePermission('DELETE_USER'), async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE users 
       SET account_status = 'deleted', updated_at = NOW() 
       WHERE id = $1 
       RETURNING id, email, account_status`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    await logAudit(req.user.id, 'DELETE_USER', 'users', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ message: 'User deleted successfully', user: result.rows[0] });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Reset user password
router.post('/users/:id/reset-password', requirePermission('RESET_PASSWORD'), async (req, res) => {
  try {
    const { new_password } = req.body;

    if (!new_password || new_password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const hashedPassword = await bcrypt.hash(new_password, 10);

    const result = await pool.query(
      `UPDATE users 
       SET password = $1, updated_at = NOW() 
       WHERE id = $2 
       RETURNING id, email`,
      [hashedPassword, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    await logAudit(req.user.id, 'RESET_PASSWORD', 'users', req.params.id, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user activity history
router.get('/users/:id/activity', requirePermission('VIEW_USERS'), async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;

    const result = await pool.query(
      `SELECT * FROM audit_logs 
       WHERE user_id = $1 
       ORDER BY created_at DESC 
       LIMIT $2 OFFSET $3`,
      [req.params.id, parseInt(limit), offset]
    );

    const countResult = await pool.query(
      'SELECT COUNT(*) as total FROM audit_logs WHERE user_id = $1',
      [req.params.id]
    );

    res.json({
      activities: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: parseInt(countResult.rows[0].total),
        totalPages: Math.ceil(parseInt(countResult.rows[0].total) / limit)
      }
    });
  } catch (error) {
    console.error('Get user activity error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all transactions
router.get('/transactions', async (req, res) => {
  try {
    const { page = 1, limit = 50, type, status, period } = req.query;
    const offset = (page - 1) * limit;

    let query = `SELECT * FROM transactions WHERE 1=1`;
    const params = [];
    let paramCount = 0;

    // Handle period filter
    if (period) {
      const now = new Date();
      let startDate;
      
      switch (period) {
        case 'today':
          startDate = new Date(now.setHours(0, 0, 0, 0));
          break;
        case 'week':
          startDate = new Date(now.setDate(now.getDate() - 7));
          break;
        case 'month':
          startDate = new Date(now.setMonth(now.getMonth() - 1));
          break;
        default:
          startDate = null;
      }
      
      if (startDate) {
        paramCount++;
        query += ` AND created_at >= $${paramCount}`;
        params.push(startDate.toISOString());
      }
    }

    if (type) {
      paramCount++;
      query += ` AND transaction_type = $${paramCount}`;
      params.push(type);
    }

    if (status) {
      paramCount++;
      query += ` AND status = $${paramCount}`;
      params.push(status);
    }

    query += ` ORDER BY created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    params.push(parseInt(limit), offset);

    const result = await pool.query(query, params);
    res.json({ transactions: result.rows });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get dashboard stats with enhanced metrics
router.get('/dashboard', requirePermission('VIEW_ANALYTICS'), async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    
    let dateFilter = '';
    const params = [];
    if (start_date && end_date) {
      dateFilter = 'WHERE created_at >= $1 AND created_at <= $2';
      params.push(start_date, end_date);
    }

    const [usersResult, transactionsResult, kycResult, activeUsersResult, g2BalanceResult] = await Promise.all([
      pool.query(`SELECT COUNT(*) as count FROM users ${dateFilter ? 'WHERE created_at >= $1 AND created_at <= $2' : ''}`, params.length > 0 ? params : []),
      pool.query(`
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN transaction_type = 'credit' THEN amount ELSE 0 END) as total_credit,
          SUM(CASE WHEN transaction_type = 'debit' THEN amount ELSE 0 END) as total_debit,
          SUM(commission) as total_commission
        FROM transactions
        ${dateFilter}
      `, params.length > 0 ? params : []),
      pool.query("SELECT COUNT(*) as count FROM users WHERE kyc_status = 'pending'"),
      pool.query("SELECT COUNT(*) as count FROM users WHERE account_status = 'active' AND last_login >= NOW() - INTERVAL '30 days'"),
      pool.query('SELECT COALESCE(SUM(balance), 0) as balance FROM g2_accounts'),
    ]);

    // Get recent activity
    const recentActivityResult = await pool.query(
      `SELECT action, resource_type, created_at, user_id
       FROM audit_logs
       ORDER BY created_at DESC
       LIMIT 10`
    );

    const recentActivity = await Promise.all(
      recentActivityResult.rows.map(async (log) => {
        if (log.user_id) {
          const userResult = await pool.query(
            'SELECT email, first_name, last_name FROM users WHERE id = $1',
            [log.user_id]
          );
          return {
            ...log,
            user: userResult.rows[0] || null
          };
        }
        return log;
      })
    );

    res.json({
      totalUsers: parseInt(usersResult.rows[0].count),
      activeUsers: parseInt(activeUsersResult.rows[0].count),
      totalTransactions: parseInt(transactionsResult.rows[0].total || 0),
      totalCredit: parseFloat(transactionsResult.rows[0].total_credit || 0),
      totalDebit: parseFloat(transactionsResult.rows[0].total_debit || 0),
      totalCommission: parseFloat(transactionsResult.rows[0].total_commission || 0),
      pendingKYC: parseInt(kycResult.rows[0].count),
      g2AccountBalance: parseFloat(g2BalanceResult.rows[0].balance || 0),
      recentActivity: recentActivity.map(act => ({
        icon: getActivityIcon(act.action),
        description: `${act.action} ${act.resource_type || ''}`,
        time: new Date(act.created_at).toLocaleString(),
        user: act.user ? `${act.user.first_name} ${act.user.last_name}` : 'System'
      }))
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

function getActivityIcon(action) {
  const icons = {
    'CREATE_USER': '👤',
    'UPDATE_USER': '✏️',
    'DELETE_USER': '🗑️',
    'SUSPEND_USER': '🚫',
    'CREATE_ROLE': '🔑',
    'UPDATE_ROLE': '✏️',
    'SEND_NOTIFICATIONS': '📧',
    'CREATE_API_KEY': '🔐',
    'DELETE_API_KEY': '🗑️',
  };
  return icons[action] || '📋';
}

// Get loans stats
router.get('/loans/stats', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        COUNT(*) as total_loans,
        SUM(amount) as total_amount,
        SUM(CASE WHEN status = 'active' THEN amount ELSE 0 END) as active_amount
      FROM loans
    `);
    res.json(result.rows[0] || { total_loans: 0, total_amount: 0, active_amount: 0 });
  } catch (error) {
    console.error('Get loans stats error:', error);
    res.json({ total_loans: 0, total_amount: 0, active_amount: 0 });
  }
});

// Get all loans
router.get('/loans', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT l.*, u.email, u.first_name, u.last_name 
      FROM loans l
      LEFT JOIN users u ON l.user_id = u.id
      ORDER BY l.created_at DESC
    `);
    res.json({ loans: result.rows });
  } catch (error) {
    console.error('Get loans error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

