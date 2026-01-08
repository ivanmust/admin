# Wallet Admin Backend Server

Backend API server for the G2 Wallet Admin Dashboard.

## Database Configuration

The server connects to PostgreSQL with the following credentials:
- **Host:** localhost
- **Port:** 5433
- **Database:** portal
- **User:** postgres
- **Password:** Mustaf@123

## Setup

1. **Install dependencies:**
   ```bash
   cd server
   npm install
   ```

2. **Create `.env` file:**
   Copy `.env.example` to `.env` and update if needed:
   ```bash
   cp .env.example .env
   ```

   The default `.env` file contains:
   ```
   DB_HOST=localhost
   DB_PORT=5433
   DB_NAME=portal
   DB_USER=postgres
   DB_PASSWORD=Mustaf@123
   JWT_SECRET=your-secret-key-change-in-production
   PORT=3000
   ```

3. **Start the server:**
   ```bash
   npm run dev
   ```

   Or for production:
   ```bash
   npm start
   ```

4. **Server will run on:** `http://localhost:3000`

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

### Admin Routes (requires authentication)
- `GET /api/admin/users` - Get all users
- `GET /api/admin/users/:id` - Get user by ID
- `PUT /api/admin/users/:id` - Update user
- `POST /api/admin/users/:id/deactivate` - Deactivate user
- `GET /api/admin/transactions` - Get all transactions
- `GET /api/admin/dashboard` - Get dashboard statistics
- `GET /api/admin/loans/stats` - Get loans statistics
- `GET /api/admin/loans` - Get all loans

### KYC Routes (requires authentication)
- `GET /api/kyc/pending` - Get pending KYC requests
- `POST /api/kyc/approve/:userId` - Approve KYC
- `POST /api/kyc/reject/:userId` - Reject KYC

### G2 Account Routes (requires authentication)
- `GET /api/g2account/balance` - Get G2 account balance
- `GET /api/g2account/summary` - Get G2 account summary
- `GET /api/g2account/transactions` - Get G2 transactions
- `POST /api/g2account/fund` - Fund G2 account
- `POST /api/g2account/create` - Create G2 account

## Database Schema

The server expects the following tables in the PostgreSQL database:

- `users` - User accounts
- `transactions` - Transaction records
- `loans` - Loan records
- `g2_accounts` - G2 Central Bank accounts
- `g2_transactions` - G2 account transactions

## Notes

- All admin routes require JWT authentication
- The JWT secret should be changed in production
- Database connection is tested on server startup

