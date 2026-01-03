import mongoose from 'mongoose';
import Assignment from './src/models/Assignment.js';
import Submission from './src/models/Submission.js';

// Test script to verify database queries work
async function testDatabase() {
  try {
    // Connect to database (assuming it's already connected via your app)
    console.log('🔍 Testing database queries...');
    
    // Test assignment ID from your request
    const assignmentId = '68fb5c10997161a4ab3137ad';
    
    console.log('1. Testing Assignment.findById...');
    const assignment = await Assignment.findById(assignmentId);
    console.log('Assignment found:', assignment ? 'YES' : 'NO');
    if (assignment) {
      console.log('Assignment title:', assignment.title);
    }
    
    console.log('2. Testing Submission.find...');
    const submissions = await Submission.find({ assignmentId: assignmentId });
    console.log('Submissions found:', submissions.length);
    
    console.log('3. Testing with populate...');
    const submissionsWithPopulate = await Submission.find({ assignmentId: assignmentId })
      .populate('studentId', 'name email');
    console.log('Submissions with populate:', submissionsWithPopulate.length);
    
    if (submissionsWithPopulate.length > 0) {
      console.log('Sample submission:', {
        id: submissionsWithPopulate[0]._id,
        studentId: submissionsWithPopulate[0].studentId,
        hasAI: submissionsWithPopulate[0].aiPercentage !== undefined
      });
    }
    
  } catch (error) {
    console.error('❌ Database test failed:', error);
  }
}

export default testDatabase;