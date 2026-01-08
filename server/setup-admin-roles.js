import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5433,
  database: process.env.DB_NAME || 'portal',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'Mustaf@123',
});

async function setupAdminRoles() {
  try {
    console.log('🔧 Setting up admin user roles...\n');

    // Get admin user
    const userResult = await pool.query(
      "SELECT id, email FROM users WHERE email = 'admin@g2.com' OR role = 'Admin' LIMIT 1"
    );

    if (userResult.rows.length === 0) {
      console.log('❌ Admin user not found');
      return;
    }

    const adminUser = userResult.rows[0];
    console.log(`✅ Found admin user: ${adminUser.email} (ID: ${adminUser.id})`);

    // Get Super Admin role
    const roleResult = await pool.query(
      "SELECT id, name FROM roles WHERE name = 'Super Admin'"
    );

    if (roleResult.rows.length === 0) {
      console.log('❌ Super Admin role not found. Make sure migrations ran successfully.');
      return;
    }

    const superAdminRole = roleResult.rows[0];
    console.log(`✅ Found role: ${superAdminRole.name} (ID: ${superAdminRole.id})`);

    // Check if already assigned
    const existingResult = await pool.query(
      'SELECT * FROM user_roles WHERE user_id = $1 AND role_id = $2',
      [adminUser.id, superAdminRole.id]
    );

    if (existingResult.rows.length > 0) {
      console.log('✅ Admin user already has Super Admin role assigned');
      return;
    }

    // Assign Super Admin role to admin user
    await pool.query(
      'INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES ($1, $2, $1)',
      [adminUser.id, superAdminRole.id]
    );

    console.log('✅ Successfully assigned Super Admin role to admin user');
    console.log('\n🎉 Admin user now has full access to all features!');

  } catch (error) {
    console.error('❌ Error setting up admin roles:', error.message);
    if (error.code === '42P01') {
      console.log('💡 Make sure you ran the database migrations first');
    }
  } finally {
    await pool.end();
  }
}

setupAdminRoles();

