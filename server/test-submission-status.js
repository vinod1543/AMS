import mongoose from 'mongoose';
import Submission from './src/models/Submission.js';

async function checkSubmission() {
  try {
    await mongoose.connect('mongodb://localhost:27017/ams');
    
    // Find the submission for assignment ID from the URL
    const assignmentId = '671ddcdf6c540f39e13262'; // From your browser URL
    
    const submission = await Submission.findOne({ assignmentId }).lean();
    
    console.log('Current submission in database:');
    console.log(JSON.stringify(submission, null, 2));
    
    if (submission) {
      console.log('\nKey fields:');
      console.log('File Name:', submission.fileName);
      console.log('File Path:', submission.filePath);
      console.log('Submitted At:', submission.submittedAt);
      console.log('Updated At:', submission.updatedAt);
      console.log('Content Text:', submission.contentText ? 'Present' : 'None');
    }
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    mongoose.disconnect();
  }
}

checkSubmission();