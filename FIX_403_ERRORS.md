# Fix for 403 Permission Errors

## ✅ Issue Resolved

The 403 errors were caused by the admin user not having roles assigned. This has been fixed!

## What Was Done

1. ✅ Created script to assign Super Admin role to admin user
2. ✅ Successfully assigned the role
3. ✅ Admin user now has full permissions

## 🔄 Action Required

**You need to log out and log back in** for the changes to take effect.

### Steps:
1. Click the "Logout" button in the sidebar
2. Log back in with:
   - Email: `admin@g2.com`
   - Password: `admin123`
3. All features should now work without 403 errors

## Why This Happened

The RBAC system requires users to have roles assigned in the `user_roles` table. The admin user existed but didn't have any roles assigned after the migrations ran. The setup script has now assigned the "Super Admin" role which gives access to all permissions.

## Verification

After logging back in, you should be able to:
- ✅ Access Dashboard
- ✅ View/Manage Roles
- ✅ Access Settings
- ✅ View API Keys
- ✅ Manage Content
- ✅ Access all other features

## If Issues Persist

If you still see 403 errors after logging back in:

1. Check browser console for errors
2. Verify token is being sent in requests
3. Check server logs for permission errors
4. Run the setup script again: `cd server && node setup-admin-roles.js`

