# Quick Start Guide - Admin Portal

## ✅ Database Migrations Complete!

The database has been successfully initialized with all required tables:
- ✅ Base tables (users, transactions, loans, g2_accounts)
- ✅ RBAC tables (roles, permissions, user_roles, role_permissions)
- ✅ Audit logs table
- ✅ System settings table
- ✅ Notification tables
- ✅ API keys table
- ✅ Content management tables
- ✅ Session management tables

## 🚀 Access the Application

### Frontend
- **URL**: http://localhost:5174
- **Status**: Should be running (check terminal)

### Backend API
- **URL**: http://localhost:3001/api
- **Status**: ✅ Running
- **Health Check**: http://localhost:3001/health

## 🔐 Login Credentials

- **Email**: `admin@g2.com`
- **Password**: `admin123`

## 📋 First Steps After Login

1. **Initialize System Settings**
   - Navigate to `/settings`
   - Click "Initialize Defaults" button
   - This sets up password policies, session timeouts, etc.

2. **Set Up MFA (Recommended)**
   - Navigate to `/security`
   - Click "Setup MFA"
   - Scan QR code with authenticator app
   - Enter 6-digit code to verify

3. **Review Roles & Permissions**
   - Navigate to `/roles`
   - Check default roles: Super Admin, Admin, Support Staff, Content Manager
   - Review permissions assigned to each role

4. **Test Features**
   - Dashboard: View metrics and statistics
   - Users: Create, edit, manage users
   - Transactions: View transaction history
   - Notifications: Send test notifications
   - Audit Logs: View system activity
   - Content: Create and manage content

## 🎯 Available Pages

- `/` - Dashboard
- `/users` - User Management
- `/transactions` - Transactions & Reports
- `/kyc` - KYC Verification
- `/g2account` - Movasafe Central Account
- `/roles` - Roles & Permissions
- `/notifications` - Notifications
- `/audit` - Audit Logs
- `/apikeys` - API Keys
- `/settings` - System Settings
- `/content` - Content Management
- `/security` - Security Settings (MFA, Sessions)

## 🔧 Troubleshooting

### If login fails:
- Check database connection in server logs
- Verify admin user exists in database
- Check server/.env file credentials

### If pages don't load:
- Check browser console for errors
- Verify frontend is running on port 5174
- Check network tab for API errors

### If features don't work:
- Ensure you've initialized settings (`/settings` → Initialize Defaults)
- Check user has proper roles/permissions
- Review audit logs for errors

## 📊 System Status

- ✅ Backend Server: Running
- ✅ Database: Connected & Migrated
- ✅ Frontend: Starting/Running
- ✅ All Routes: Registered
- ✅ Dependencies: Installed

**You're all set! The admin portal is ready to use.**

