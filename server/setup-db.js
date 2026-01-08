import pkg from 'pg';
import dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

dotenv.config();

const { Pool } = pkg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5433'),
  database: process.env.DB_NAME || 'portal',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'Mustaf@123',
});

async function setupDatabase() {
  try {
    console.log('Setting up database tables...');
    
    // Read SQL file
    const sqlPath = join(__dirname, 'migrations', '001_create_tables.sql');
    const sql = readFileSync(sqlPath, 'utf8');
    
    // Execute SQL
    await pool.query(sql);
    
    console.log('✅ Database tables created successfully!');
    
    // Verify admin user
    const adminCheck = await pool.query(
      "SELECT id, email, role FROM users WHERE email = 'admin@g2.com'"
    );
    
    if (adminCheck.rows.length > 0) {
      console.log('✅ Admin user created:');
      console.log('   Email: admin@g2.com');
      console.log('   Password: admin123');
      console.log('   Role: Admin');
    }
    
  } catch (error) {
    console.error('❌ Error setting up database:');
    console.error('Error:', error.message);
    if (error.code) {
      console.error('Code:', error.code);
    }
    process.exit(1);
  } finally {
    await pool.end();
  }
}

setupDatabase();

