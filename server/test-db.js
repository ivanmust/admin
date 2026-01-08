import pkg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pkg;

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5433'),
  database: process.env.DB_NAME || 'portal',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'Mustaf@123',
});

async function testConnection() {
  try {
    console.log('Testing database connection...');
    console.log('Config:', {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || '5433',
      database: process.env.DB_NAME || 'portal',
      user: process.env.DB_USER || 'postgres',
    });

    // Test connection
    const result = await pool.query('SELECT NOW()');
    console.log('✅ Database connection successful!');
    console.log('Current time:', result.rows[0].now);

    // Check if users table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'users'
      );
    `);

    if (tableCheck.rows[0].exists) {
      console.log('✅ Users table exists');
      
      // Get table structure
      const columns = await pool.query(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = 'users'
        ORDER BY ordinal_position;
      `);
      
      console.log('\nUsers table columns:');
      columns.rows.forEach(col => {
        console.log(`  - ${col.column_name} (${col.data_type})`);
      });

      // Check for admin user
      const adminCheck = await pool.query(
        "SELECT id, email, role FROM users WHERE email = 'admin@g2.com'"
      );
      
      if (adminCheck.rows.length > 0) {
        console.log('\n✅ Admin user found:');
        console.log('  Email:', adminCheck.rows[0].email);
        console.log('  Role:', adminCheck.rows[0].role);
      } else {
        console.log('\n⚠️  Admin user (admin@g2.com) not found');
        console.log('   You may need to create this user in the database');
      }

      // Count total users
      const count = await pool.query('SELECT COUNT(*) as count FROM users');
      console.log(`\nTotal users in database: ${count.rows[0].count}`);
    } else {
      console.log('❌ Users table does not exist');
      console.log('   You need to create the users table in your database');
    }

  } catch (error) {
    console.error('❌ Database connection failed:');
    console.error('Error:', error.message);
    console.error('Code:', error.code);
    if (error.code === 'ECONNREFUSED') {
      console.error('\n💡 Make sure PostgreSQL is running on port 5433');
    } else if (error.code === '3D000') {
      console.error('\n💡 Database "portal" does not exist. Please create it first.');
    } else if (error.code === '28P01') {
      console.error('\n💡 Authentication failed. Check your username and password.');
    }
  } finally {
    await pool.end();
  }
}

testConnection();

