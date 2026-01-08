// Quick test script to verify setup
import axios from 'axios';

const API_URL = 'http://localhost:3001/api';

async function testSetup() {
  console.log('🧪 Testing Admin Portal Setup...\n');

  // Test 1: Health Check
  try {
    const health = await axios.get(`${API_URL.replace('/api', '')}/health`);
    console.log('✅ Backend server is running');
    console.log('   Response:', health.data);
  } catch (error) {
    console.log('❌ Backend server is not responding');
    console.log('   Error:', error.message);
    return;
  }

  // Test 2: Check if database tables exist (via a simple endpoint)
  try {
    const roles = await axios.get(`${API_URL}/roles`, {
      headers: { Authorization: 'Bearer test' }
    });
    console.log('✅ Roles endpoint exists');
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('✅ Roles endpoint exists (auth required as expected)');
    } else if (error.response?.status === 404) {
      console.log('⚠️  Roles endpoint not found - may need to check routes');
    } else {
      console.log('⚠️  Roles endpoint error:', error.response?.status, error.response?.data?.error);
    }
  }

  // Test 3: Check auth endpoint
  try {
    const auth = await axios.post(`${API_URL}/auth/login`, {
      email: 'admin@g2.com',
      password: 'admin123'
    });
    console.log('✅ Login endpoint working');
    console.log('   User:', auth.data.user?.email);
  } catch (error) {
    console.log('⚠️  Login test failed');
    console.log('   Status:', error.response?.status);
    console.log('   Error:', error.response?.data?.error || error.message);
    if (error.response?.status === 500) {
      console.log('   💡 This might indicate database connection issues');
      console.log('   💡 Make sure PostgreSQL is running and migrations are applied');
    }
  }

  console.log('\n📋 Next Steps:');
  console.log('   1. Ensure PostgreSQL is running');
  console.log('   2. Run database migrations:');
  console.log('      psql -U postgres -d portal -f server/migrations/001_create_tables.sql');
  console.log('      psql -U postgres -d portal -f server/migrations/002_rbac_and_permissions.sql');
  console.log('   3. Check server/.env file for database credentials');
  console.log('   4. Frontend should be available at http://localhost:5174');
}

testSetup().catch(console.error);

