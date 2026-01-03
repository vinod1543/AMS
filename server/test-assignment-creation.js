/**
 * Test Assignment Creation with File Upload
 * 
 * This script tests assignment creation to identify file upload issues
 */

import FormData from 'form-data';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function testAssignmentCreation() {
  try {
    console.log('=== ASSIGNMENT CREATION TEST ===');
    
    // Test token (replace with a valid teacher token)
    const authToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY3MWE1OWJhODBlODMzYzE3YzcwYmM2ZCIsInJvbGUiOiJ0ZWFjaGVyIiwiaWF0IjoxNzI5Nzc1MTk0LCJleHAiOjE3Mjk4NjE1OTR9.GBg0o6F6GaJxe1_a3zZV15pqhG5w2pMzdhJj-lBPbw8';
    
    // Test 1: Assignment creation WITHOUT file
    console.log('\n--- Test 1: Assignment WITHOUT file ---');
    
    const formDataNoFile = new FormData();
    formDataNoFile.append('title', 'Test Assignment No File');
    formDataNoFile.append('description', 'Test assignment without file attachment');
    formDataNoFile.append('dueAt', new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString());
    formDataNoFile.append('studentIds', JSON.stringify(['671a59ba80e833c17c70bc6c']));
    formDataNoFile.append('notify24h', 'true');
    formDataNoFile.append('notifyAtDue', 'true');
    
    try {
      const response1 = await axios.post('http://localhost:5000/api/assignments', formDataNoFile, {
        headers: {
          'Authorization': `Bearer ${authToken}`,
          ...formDataNoFile.getHeaders()
        }
      });
      console.log('✅ SUCCESS: Assignment created without file');
      console.log('Assignment ID:', response1.data._id);
    } catch (error1) {
      console.log('❌ FAILED: Assignment creation without file');
      console.log('Error:', error1.response?.data || error1.message);
    }
    
    // Test 2: Assignment creation WITH file
    console.log('\n--- Test 2: Assignment WITH file ---');
    
    // Create a test file if it doesn't exist
    const testFilePath = path.join(__dirname, 'test-assignment.pdf');
    if (!fs.existsSync(testFilePath)) {
      fs.writeFileSync(testFilePath, 'Test PDF content for assignment');
    }
    
    const formDataWithFile = new FormData();
    formDataWithFile.append('title', 'Test Assignment With File');
    formDataWithFile.append('description', 'Test assignment with file attachment');
    formDataWithFile.append('dueAt', new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString());
    formDataWithFile.append('studentIds', JSON.stringify(['671a59ba80e833c17c70bc6c']));
    formDataWithFile.append('notify24h', 'true');
    formDataWithFile.append('notifyAtDue', 'true');
    formDataWithFile.append('file', fs.createReadStream(testFilePath));
    
    try {
      const response2 = await axios.post('http://localhost:5000/api/assignments', formDataWithFile, {
        headers: {
          'Authorization': `Bearer ${authToken}`,
          ...formDataWithFile.getHeaders()
        },
        timeout: 30000 // 30 second timeout
      });
      console.log('✅ SUCCESS: Assignment created with file');
      console.log('Assignment ID:', response2.data._id);
      console.log('File info:', {
        fileName: response2.data.fileName,
        filePath: response2.data.filePath,
        fileSize: response2.data.fileSize
      });
    } catch (error2) {
      console.log('❌ FAILED: Assignment creation with file');
      console.log('Error status:', error2.response?.status);
      console.log('Error data:', error2.response?.data);
      console.log('Error message:', error2.message);
      
      if (error2.code === 'ECONNABORTED') {
        console.log('Request timed out - server might be processing too long');
      }
    }
    
  } catch (error) {
    console.error('Test setup error:', error);
  }
}

testAssignmentCreation();