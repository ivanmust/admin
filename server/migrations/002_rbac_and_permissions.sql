-- Roles table
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    is_system_role BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Permissions table
CREATE TABLE IF NOT EXISTS permissions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    resource VARCHAR(100),
    action VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Role permissions junction table
CREATE TABLE IF NOT EXISTS role_permissions (
    role_id INTEGER REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INTEGER REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

-- User roles junction table (many-to-many)
CREATE TABLE IF NOT EXISTS user_roles (
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    role_id INTEGER REFERENCES roles(id) ON DELETE CASCADE,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    assigned_by INTEGER REFERENCES users(id),
    PRIMARY KEY (user_id, role_id)
);

-- Audit logs table
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100),
    resource_id INTEGER,
    ip_address VARCHAR(45),
    user_agent TEXT,
    request_data JSONB,
    response_data JSONB,
    status VARCHAR(50) DEFAULT 'success',
    error_message TEXT,
    duration_ms INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- System settings table
CREATE TABLE IF NOT EXISTS system_settings (
    id SERIAL PRIMARY KEY,
    key VARCHAR(255) UNIQUE NOT NULL,
    value TEXT,
    type VARCHAR(50) DEFAULT 'string',
    category VARCHAR(100),
    description TEXT,
    is_encrypted BOOLEAN DEFAULT false,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INTEGER REFERENCES users(id)
);

-- Notification templates table
CREATE TABLE IF NOT EXISTS notification_templates (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL, -- email, sms, push
    subject VARCHAR(255),
    body TEXT NOT NULL,
    variables JSONB,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id)
);

-- Notifications table
CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    template_id INTEGER REFERENCES notification_templates(id),
    recipient_id INTEGER REFERENCES users(id),
    recipient_email VARCHAR(255),
    recipient_phone VARCHAR(20),
    type VARCHAR(50) NOT NULL,
    subject VARCHAR(255),
    body TEXT NOT NULL,
    status VARCHAR(50) DEFAULT 'pending', -- pending, sent, failed, delivered
    sent_at TIMESTAMP,
    delivered_at TIMESTAMP,
    error_message TEXT,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id)
);

-- API keys table
CREATE TABLE IF NOT EXISTS api_keys (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    key_hash VARCHAR(255) NOT NULL,
    key_prefix VARCHAR(20) NOT NULL,
    user_id INTEGER REFERENCES users(id),
    permissions JSONB,
    is_active BOOLEAN DEFAULT true,
    last_used_at TIMESTAMP,
    expires_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id)
);

-- User sessions table for session management
CREATE TABLE IF NOT EXISTS user_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Content/media table
CREATE TABLE IF NOT EXISTS content (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL, -- article, media, document, etc.
    content TEXT,
    file_path VARCHAR(500),
    file_type VARCHAR(100),
    file_size BIGINT,
    status VARCHAR(50) DEFAULT 'draft', -- draft, review, approved, published, archived
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id),
    approved_by INTEGER REFERENCES users(id),
    published_at TIMESTAMP
);

-- Add account_status to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS account_status VARCHAR(50) DEFAULT 'active'; -- active, suspended, locked, deleted
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_secret VARCHAR(255);

-- Insert default roles
INSERT INTO roles (name, description, is_system_role) VALUES
    ('Super Admin', 'Full system access with all permissions', true),
    ('Admin', 'Administrative access with limited permissions', true),
    ('Support Staff', 'Support and customer service access', true),
    ('Content Manager', 'Content creation and management access', true)
ON CONFLICT (name) DO NOTHING;

-- Insert default permissions
INSERT INTO permissions (name, description, resource, action) VALUES
    -- User permissions
    ('VIEW_USERS', 'View user list and details', 'users', 'read'),
    ('CREATE_USER', 'Create new users', 'users', 'create'),
    ('UPDATE_USER', 'Update user information', 'users', 'update'),
    ('DELETE_USER', 'Delete users', 'users', 'delete'),
    ('SUSPEND_USER', 'Suspend user accounts', 'users', 'suspend'),
    ('RESET_PASSWORD', 'Reset user passwords', 'users', 'reset_password'),
    ('ASSIGN_ROLE_TO_USER', 'Assign roles to users', 'users', 'assign_role'),
    ('REMOVE_ROLE_FROM_USER', 'Remove roles from users', 'users', 'remove_role'),
    
    -- Role permissions
    ('VIEW_ROLES', 'View roles list', 'roles', 'read'),
    ('CREATE_ROLE', 'Create new roles', 'roles', 'create'),
    ('UPDATE_ROLE', 'Update roles', 'roles', 'update'),
    ('DELETE_ROLE', 'Delete roles', 'roles', 'delete'),
    ('CAN_ADD_PERMISSION_TO_ROLE', 'Add permissions to roles', 'roles', 'add_permission'),
    ('CAN_REMOVE_PERMISSION_FROM_ROLE', 'Remove permissions from roles', 'roles', 'remove_permission'),
    
    -- Transaction permissions
    ('VIEW_TRANSACTIONS', 'View transactions', 'transactions', 'read'),
    ('EXPORT_TRANSACTIONS', 'Export transaction data', 'transactions', 'export'),
    ('REFUND_TRANSACTION', 'Refund transactions', 'transactions', 'refund'),
    
    -- Notification permissions
    ('VIEW_NOTIFICATIONS', 'View notifications', 'notifications', 'read'),
    ('SEND_NOTIFICATIONS', 'Send notifications', 'notifications', 'create'),
    ('DELETE_NOTIFICATIONS', 'Delete notifications', 'notifications', 'delete'),
    ('MANAGE_TEMPLATES', 'Manage notification templates', 'notifications', 'manage_templates'),
    
    -- Audit log permissions
    ('VIEW_LOGS', 'View audit logs', 'audit_logs', 'read'),
    ('EXPORT_LOGS', 'Export audit logs', 'audit_logs', 'export'),
    
    -- API key permissions
    ('CAN_CREATE_API_KEY', 'Create API keys', 'api_keys', 'create'),
    ('CAN_VIEW_API_KEY', 'View API keys', 'api_keys', 'read'),
    ('CAN_DELETE_API_KEY', 'Delete API keys', 'api_keys', 'delete'),
    
    -- System settings permissions
    ('MANAGE_SYSTEM_SETTINGS', 'Manage system settings', 'settings', 'update'),
    ('VIEW_SYSTEM_SETTINGS', 'View system settings', 'settings', 'read'),
    
    -- Analytics permissions
    ('VIEW_ANALYTICS', 'View analytics and reports', 'analytics', 'read'),
    ('EXPORT_ANALYTICS', 'Export analytics data', 'analytics', 'export'),
    
    -- Content permissions
    ('VIEW_CONTENT', 'View content', 'content', 'read'),
    ('CREATE_CONTENT', 'Create content', 'content', 'create'),
    ('UPDATE_CONTENT', 'Update content', 'content', 'update'),
    ('DELETE_CONTENT', 'Delete content', 'content', 'delete'),
    ('APPROVE_CONTENT', 'Approve content', 'content', 'approve'),
    ('PUBLISH_CONTENT', 'Publish content', 'content', 'publish')
ON CONFLICT (name) DO NOTHING;

-- Assign permissions to Super Admin role
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Super Admin'
ON CONFLICT DO NOTHING;

-- Assign basic permissions to Admin role
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Admin'
AND p.name IN (
    'VIEW_USERS', 'UPDATE_USER', 'SUSPEND_USER',
    'VIEW_TRANSACTIONS', 'EXPORT_TRANSACTIONS',
    'VIEW_NOTIFICATIONS', 'SEND_NOTIFICATIONS',
    'VIEW_LOGS', 'VIEW_ANALYTICS', 'EXPORT_ANALYTICS',
    'VIEW_CONTENT', 'CREATE_CONTENT', 'UPDATE_CONTENT'
)
ON CONFLICT DO NOTHING;

-- Assign permissions to Support Staff role
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Support Staff'
AND p.name IN (
    'VIEW_USERS', 'VIEW_TRANSACTIONS',
    'VIEW_NOTIFICATIONS', 'SEND_NOTIFICATIONS',
    'VIEW_LOGS'
)
ON CONFLICT DO NOTHING;

-- Assign permissions to Content Manager role
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Content Manager'
AND p.name IN (
    'VIEW_CONTENT', 'CREATE_CONTENT', 'UPDATE_CONTENT',
    'APPROVE_CONTENT', 'PUBLISH_CONTENT'
)
ON CONFLICT DO NOTHING;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_id ON notifications(recipient_id);
CREATE INDEX IF NOT EXISTS idx_notifications_status ON notifications(status);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON api_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_content_status ON content(status);
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role_id ON user_roles(role_id);

