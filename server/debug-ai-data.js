import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

// Connect to database
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/ams')
  .then(async () => {
    console.log('Connected to MongoDB');
    
    // Create submission schema
    const submissionSchema = new mongoose.Schema({}, { strict: false });
    const Submission = mongoose.model('Submission', submissionSchema);
    
    // Get submissions for the assignment
    const assignmentId = '68fb5c10997161a4ab3137ad';
    const submissions = await Submission.find({ assignmentId }).lean();
    
    console.log('\n=== AI DETECTION DATA DEBUG ===');
    console.log(`Found ${submissions.length} submissions for assignment ${assignmentId}`);
    
    if (submissions.length > 0) {
      submissions.forEach((sub, index) => {
        console.log(`\nSubmission ${index + 1}:`);
        console.log('- File:', sub.fileName);
        console.log('- aiPercentage:', sub.aiPercentage);
        console.log('- aiConfidence:', sub.aiConfidence);
        console.log('- aiAnalyzedAt:', sub.aiAnalyzedAt);
        console.log('- aiMetadata:', JSON.stringify(sub.aiMetadata, null, 2));
      });
    }
    
    mongoose.connection.close();
  })
  .catch(err => {
    console.error('Database connection error:', err);
    process.exit(1);
  });