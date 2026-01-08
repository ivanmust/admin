import pool from '../db.js';

/**
 * Check if user has a specific permission
 */
export const hasPermission = async (userId, permissionName) => {
  try {
    const result = await pool.query(
      `SELECT COUNT(*) > 0 as has_permission
       FROM user_roles ur
       JOIN role_permissions rp ON ur.role_id = rp.role_id
       JOIN permissions p ON rp.permission_id = p.id
       WHERE ur.user_id = $1 AND p.name = $2`,
      [userId, permissionName]
    );
    return result.rows[0]?.has_permission || false;
  } catch (error) {
    console.error('Permission check error:', error);
    return false;
  }
};

/**
 * Check if user has any of the specified roles
 */
export const hasRole = async (userId, roleNames) => {
  try {
    const roleArray = Array.isArray(roleNames) ? roleNames : [roleNames];
    const result = await pool.query(
      `SELECT COUNT(*) > 0 as has_role
       FROM user_roles ur
       JOIN roles r ON ur.role_id = r.id
       WHERE ur.user_id = $1 AND r.name = ANY($2::text[])`,
      [userId, roleArray]
    );
    return result.rows[0]?.has_role || false;
  } catch (error) {
    console.error('Role check error:', error);
    return false;
  }
};

/**
 * Middleware to require a specific permission
 */
export const requirePermission = (permissionName) => {
  return async (req, res, next) => {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const hasAccess = await hasPermission(req.user.id, permissionName);
    if (!hasAccess) {
      return res.status(403).json({ 
        error: 'Insufficient permissions',
        required: permissionName 
      });
    }

    next();
  };
};

/**
 * Middleware to require any of the specified roles
 */
export const requireRole = (...roleNames) => {
  return async (req, res, next) => {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const hasAccess = await hasRole(req.user.id, roleNames);
    if (!hasAccess) {
      return res.status(403).json({ 
        error: 'Insufficient role access',
        required: roleNames 
      });
    }

    next();
  };
};

/**
 * Get all permissions for a user
 */
export const getUserPermissions = async (userId) => {
  try {
    const result = await pool.query(
      `SELECT DISTINCT p.name, p.description, p.resource, p.action
       FROM user_roles ur
       JOIN role_permissions rp ON ur.role_id = rp.role_id
       JOIN permissions p ON rp.permission_id = p.id
       WHERE ur.user_id = $1
       ORDER BY p.resource, p.action`,
      [userId]
    );
    return result.rows;
  } catch (error) {
    console.error('Get user permissions error:', error);
    return [];
  }
};

/**
 * Get all roles for a user
 */
export const getUserRoles = async (userId) => {
  try {
    const result = await pool.query(
      `SELECT r.id, r.name, r.description
       FROM user_roles ur
       JOIN roles r ON ur.role_id = r.id
       WHERE ur.user_id = $1`,
      [userId]
    );
    return result.rows;
  } catch (error) {
    console.error('Get user roles error:', error);
    return [];
  }
};

/**
 * Audit log helper
 */
export const logAudit = async (userId, action, resourceType, resourceId, data = {}) => {
  try {
    const ipAddress = data.ipAddress || null;
    const userAgent = data.userAgent || null;
    const requestData = data.requestData || null;
    const responseData = data.responseData || null;
    const status = data.status || 'success';
    const errorMessage = data.errorMessage || null;
    const duration = data.duration || null;

    await pool.query(
      `INSERT INTO audit_logs 
       (user_id, action, resource_type, resource_id, ip_address, user_agent, 
        request_data, response_data, status, error_message, duration_ms)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [userId, action, resourceType, resourceId, ipAddress, userAgent,
       requestData ? JSON.stringify(requestData) : null,
       responseData ? JSON.stringify(responseData) : null,
       status, errorMessage, duration]
    );
  } catch (error) {
    console.error('Audit log error:', error);
    // Don't throw - audit logging should not break the main flow
  }
};

