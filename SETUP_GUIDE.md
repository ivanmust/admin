# Admin Portal Setup Guide

Complete setup instructions for the Movasafe Admin Portal.

## Prerequisites

- Node.js 18+ installed
- PostgreSQL database running
- npm or yarn package manager

## Backend Setup

### 1. Install Dependencies

```bash
cd server
npm install
```

This will install:
- Express.js
- PostgreSQL client (pg)
- JWT authentication (jsonwebtoken)
- Password hashing (bcryptjs)
- MFA support (speakeasy, qrcode)
- CORS and environment variables

### 2. Database Configuration

Create a `.env` file in the `server` directory:

```env
DB_HOST=localhost
DB_PORT=5433
DB_NAME=portal
DB_USER=postgres
DB_PASSWORD=Mustaf@123
JWT_SECRET=your-secret-key-change-in-production
PORT=3001
NODE_ENV=development
```

### 3. Run Database Migrations

```bash
cd server
psql -U postgres -d portal -f migrations/001_create_tables.sql
psql -U postgres -d portal -f migrations/002_rbac_and_permissions.sql
```

### 4. Start Backend Server

```bash
cd server
npm run dev
```

The server will run on `http://localhost:3001`

## Frontend Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configuration

Create a `.env` file in the root directory (optional):

```env
VITE_API_URL=http://localhost:3001/api
```

### 3. Start Development Server

```bash
npm run dev
```

The frontend will run on `http://localhost:5174` (or another port if 5174 is busy)

## Initial Setup

### 1. Login

- URL: `http://localhost:5174/login`
- Default admin: `admin@g2.com` / `admin123`

### 2. Initialize System Settings

1. Navigate to `/settings`
2. Click "Initialize Defaults" button
3. Review and configure settings as needed

### 3. Setup MFA (Recommended)

1. Navigate to `/security`
2. Click "Setup MFA"
3. Scan QR code with authenticator app (Google Authenticator, Authy, etc.)
4. Enter 6-digit code to verify and enable

### 4. Configure Roles and Permissions

1. Navigate to `/roles`
2. Review default roles (Super Admin, Admin, Support Staff, Content Manager)
3. Create custom roles if needed
4. Assign permissions to roles

### 5. Create Notification Templates

1. Navigate to `/notifications`
2. Click "Manage Templates"
3. Create templates for common notifications

## Features Overview

### Dashboard (`/`)
- Real-time metrics
- Date range filtering
- CSV export
- Recent activity
- Loans monitoring

### User Management (`/users`)
- Create, update, delete users
- Suspend/activate accounts
- Role assignment
- Password reset
- Activity history
- CSV export

### Transactions (`/transactions`)
- View all transactions
- Filter by date range
- CSV export
- Commission tracking

### KYC Verification (`/kyc`)
- Approve/reject KYC requests
- View pending submissions

### Roles & Permissions (`/roles`)
- Create custom roles
- Assign permissions
- Manage role hierarchy

### Notifications (`/notifications`)
- Send notifications (Email, SMS, Push)
- Template management
- Bulk sending
- Delivery tracking

### Audit Logs (`/audit`)
- View all system activities
- Advanced filtering
- CSV export
- Compliance reporting

### API Keys (`/apikeys`)
- Create API keys
- Revoke/delete keys
- Usage tracking

### System Settings (`/settings`)
- Configure system parameters
- Password policies
- Security settings
- Feature flags

### Content Management (`/content`)
- Create and manage content
- Approval workflow
- Publishing system
- Search and filtering

### Security (`/security`)
- MFA setup and management
- Password policy view
- Session management
- Revoke sessions

## Production Deployment

### 1. Build Frontend

```bash
npm run build
```

### 2. Environment Variables

Set production environment variables:
- Strong JWT secret
- Secure database credentials
- Production API URL

### 3. Security Checklist

- [ ] Change default admin password
- [ ] Enable MFA for all admin accounts
- [ ] Configure strong password policies
- [ ] Set up SSL/TLS certificates
- [ ] Configure CORS properly
- [ ] Enable rate limiting
- [ ] Set up monitoring and logging
- [ ] Regular database backups

## Troubleshooting

### Database Connection Issues

- Verify PostgreSQL is running
- Check database credentials in `.env`
- Ensure database exists: `CREATE DATABASE portal;`

### Authentication Issues

- Verify JWT_SECRET is set
- Check token expiration
- Clear browser localStorage if needed

### Permission Errors

- Ensure user has correct roles assigned
- Check role permissions in database
- Verify middleware is working

### MFA Issues

- Ensure `speakeasy` and `qrcode` packages are installed
- Check time synchronization on server
- Verify authenticator app time is correct

## Support

For issues or questions, check:
1. Server logs in terminal
2. Browser console for frontend errors
3. Database logs
4. Audit logs in admin portal

