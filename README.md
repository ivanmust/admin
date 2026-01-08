# G2 Wallet Admin Dashboard

Web-based admin dashboard for managing the G2 Digital Wallet system.

## Features

- ✅ **Dashboard** - Real-time metrics, date filtering, CSV export
- ✅ **User Management** - Full CRUD, role assignment, suspend/activate, password reset
- ✅ **Transaction Reports** - View all transactions with filtering and export
- ✅ **KYC Verification** - Approve/reject KYC submissions
- ✅ **Roles & Permissions** - RBAC system with fine-grained permissions
- ✅ **Notifications** - Send notifications, template management, bulk sending
- ✅ **Audit Logs** - Complete activity tracking with filtering and export
- ✅ **API Keys** - Secure API key management
- ✅ **System Settings** - Configuration management
- ✅ **Content Management** - Content creation, approval workflow, publishing
- ✅ **Security** - MFA, password policies, session management

## Setup

1. **Install dependencies:**
   ```bash
   cd admin
   npm install
   ```

2. **Start development server:**
   ```bash
   npm run dev
   ```

3. **Access dashboard:**
   - Open browser: `http://localhost:5174`
   - Login with: `admin@g2.com` / `admin123`

## Build for Production

```bash
npm run build
```

The built files will be in the `dist/` directory.

## Configuration

The dashboard connects to the backend API at `http://localhost:3000/api` by default.

To change the API URL, create a `.env` file:
```
VITE_API_URL=http://your-api-url:3000/api
```

## Pages

- **Dashboard** (`/`) - Overview and statistics with date filtering
- **Users** (`/users`) - Complete user management with CRUD operations
- **Transactions** (`/transactions`) - Transaction history and reports
- **KYC** (`/kyc`) - KYC verification requests
- **G2 Central Account** (`/g2account`) - Movasafe Central Bank Account management
- **Roles & Permissions** (`/roles`) - Role-based access control
- **Notifications** (`/notifications`) - Notification management and sending
- **Audit Logs** (`/audit`) - System activity tracking
- **API Keys** (`/apikeys`) - API key management
- **Settings** (`/settings`) - System configuration
- **Content** (`/content`) - Content management and publishing
- **Security** (`/security`) - MFA and security settings

## Tech Stack

**Frontend:**
- React 18
- Vite
- React Router
- Axios
- CSS (no framework - lightweight)

**Backend:**
- Node.js / Express
- PostgreSQL
- JWT Authentication
- bcryptjs (password hashing)
- speakeasy (MFA/TOTP)
- qrcode (MFA QR codes)

## Setup

See [SETUP_GUIDE.md](./SETUP_GUIDE.md) for complete setup instructions.

Quick start:
```bash
# Backend
cd server
npm install
npm run dev

# Frontend (in root directory)
npm install
npm run dev
```

## Database Migrations

Run migrations in order:
```bash
psql -U postgres -d portal -f server/migrations/001_create_tables.sql
psql -U postgres -d portal -f server/migrations/002_rbac_and_permissions.sql
```
