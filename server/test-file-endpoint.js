// Test script to check assignment file endpoints
import Assignment from './src/models/Assignment.js';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

// Connect to database
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/ams');
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

const testFileEndpoints = async () => {
  await connectDB();
  
  try {
    // Get all assignments
    const assignments = await Assignment.find({}).populate('teacherId', 'name email');
    
    console.log('\n=== ASSIGNMENTS WITH FILES ===');
    assignments.forEach((assignment, index) => {
      console.log(`\n${index + 1}. Assignment: ${assignment.title}`);
      console.log(`   ID: ${assignment._id}`);
      console.log(`   Teacher: ${assignment.teacherId?.name || 'Unknown'}`);
      console.log(`   File Name: ${assignment.fileName || 'NO FILE'}`);
      console.log(`   File Path: ${assignment.filePath || 'NO PATH'}`);
      
      if (assignment.filePath) {
        const fileExists = fs.existsSync(assignment.filePath);
        console.log(`   File Exists: ${fileExists ? 'YES' : 'NO'}`);
        
        if (fileExists) {
          const stats = fs.statSync(assignment.filePath);
          console.log(`   File Size: ${stats.size} bytes`);
          console.log(`   Modified: ${stats.mtime}`);
        }
      }
      
      console.log(`   API Endpoint: http://localhost:5000/api/assignments/${assignment._id}/file`);
    });
    
    console.log('\n=== SUMMARY ===');
    console.log(`Total assignments: ${assignments.length}`);
    const withFiles = assignments.filter(a => a.fileName && a.filePath);
    console.log(`Assignments with files: ${withFiles.length}`);
    const existingFiles = withFiles.filter(a => fs.existsSync(a.filePath));
    console.log(`Files that exist on disk: ${existingFiles.length}`);
    
  } catch (error) {
    console.error('Error testing file endpoints:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
};

testFileEndpoints();