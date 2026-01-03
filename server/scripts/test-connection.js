import mongoose from 'mongoose';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

async function testConnection() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  
  if (!uri) {
    console.error('❌ No MongoDB URI found in environment variables');
    process.exit(1);
  }

  console.log('🔍 Testing MongoDB connection...');
  console.log('🔗 URI:', uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@'));

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 10000,
    });
    
    console.log('✅ Connection successful!');
    console.log('📊 Database:', mongoose.connection.db.databaseName);
    console.log('🔌 Host:', mongoose.connection.host);
    console.log('🏷️  Name:', mongoose.connection.name);
    
    // Test a simple operation
    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log('📁 Collections:', collections.length);
    
    await mongoose.disconnect();
    console.log('👋 Disconnected successfully');
    
  } catch (error) {
    console.error('❌ Connection failed:', error.message);
    
    if (error.message.includes('ENOTFOUND')) {
      console.error('\n🌐 Network connectivity issue detected');
      console.error('💡 Troubleshooting steps:');
      console.error('   1. Check your internet connection');
      console.error('   2. Verify MongoDB Atlas cluster status');
      console.error('   3. Check IP whitelist (0.0.0.0/0 for development)');
      console.error('   4. Verify your connection string');
      console.error('   5. Try using a VPN if behind corporate firewall');
    }
    
    process.exit(1);
  }
}

testConnection();