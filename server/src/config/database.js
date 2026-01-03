import mongoose from 'mongoose';

export async function connectDB() {
  try {
    let uri = process.env.MONGODB_URI || process.env.MONGO_URI;
    
    if (!uri) {
      console.log('⚠️ No MongoDB URI found in environment variables');
      console.log('💡 Falling back to local MongoDB...');
      uri = 'mongodb://localhost:27017/assignment_management';
    }

    console.log('Attempting to connect to MongoDB...');
    console.log('🔗 Connection URI:', uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@')); // Hide password in logs
    
    // Enhanced connection options for better reliability
    const options = {
      dbName: 'ams',
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    };

    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, options);
    
    console.log('✅ MongoDB connected successfully');
    console.log('📊 Database:', mongoose.connection.db.databaseName);
    
    // Handle connection events
    mongoose.connection.on('error', (err) => {
      console.error('❌ MongoDB connection error:', err);
    });
    
    mongoose.connection.on('disconnected', () => {
      console.log('⚠️ MongoDB disconnected');
    });
    
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      console.log('📴 MongoDB connection closed through app termination');
      process.exit(0);
    });
    
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    
    // Provide helpful error messages
    if (error.message.includes('ENOTFOUND')) {
      console.error('🌐 Network Error: Cannot reach MongoDB Atlas');
      console.error('💡 Possible solutions:');
      console.error('   1. Check your internet connection');
      console.error('   2. Verify your MongoDB Atlas cluster is running');
      console.error('   3. Check your IP whitelist in MongoDB Atlas');
      console.error('   4. Try using a local MongoDB instance instead');
      console.error('   5. Check if your firewall is blocking the connection');
      
      // Try local fallback
      console.log('\n🔄 Attempting to connect to local MongoDB...');
      try {
        const localUri = 'mongodb://localhost:27017/assignment_management';
        await mongoose.connect(localUri, {
          dbName: 'ams',
          serverSelectionTimeoutMS: 3000,
        });
        console.log('✅ Connected to local MongoDB successfully');
        return;
      } catch (localError) {
        console.error('❌ Local MongoDB connection also failed:', localError.message);
        console.error('💡 To set up local MongoDB:');
        console.error('   1. Download MongoDB Community Server');
        console.error('   2. Install and start MongoDB service');
        console.error('   3. Restart your application');
      }
    }
    
    process.exit(1);
  }
}
