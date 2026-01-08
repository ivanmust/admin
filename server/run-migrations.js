import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5433,
  database: process.env.DB_NAME || 'portal',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'Mustaf@123',
});

async function runMigration(fileName) {
  try {
    const filePath = path.join(__dirname, 'migrations', fileName);
    const sql = fs.readFileSync(filePath, 'utf8');
    
    console.log(`\n📄 Running migration: ${fileName}`);
    await pool.query(sql);
    console.log(`✅ Migration ${fileName} completed successfully`);
    return true;
  } catch (error) {
    console.error(`❌ Error running migration ${fileName}:`, error.message);
    if (error.code === '42P01') {
      console.log('   (Table already exists or will be created)');
    }
    return false;
  }
}

async function main() {
  console.log('🚀 Starting database migrations...\n');
  
  try {
    // Test connection
    await pool.query('SELECT NOW()');
    console.log('✅ Connected to database');
    
    // Run migrations
    const migration1 = await runMigration('001_create_tables.sql');
    const migration2 = await runMigration('002_rbac_and_permissions.sql');
    
    if (migration1 && migration2) {
      console.log('\n✅ All migrations completed successfully!');
    } else {
      console.log('\n⚠️  Some migrations had issues. Check the output above.');
    }
    
  } catch (error) {
    console.error('❌ Database connection error:', error.message);
    console.log('\n💡 Make sure:');
    console.log('   1. PostgreSQL is running');
    console.log('   2. Database "portal" exists');
    console.log('   3. Credentials in .env are correct');
  } finally {
    await pool.end();
  }
}

main();

