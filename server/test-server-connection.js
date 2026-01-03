import axios from 'axios';

async function testSubmissionUpdate() {
  try {
    // Test if the server is responding
    console.log('Testing server connectivity...');
    
    // This would be your actual auth token - replace with a real one from browser
    const authToken = 'your-auth-token-here';
    
    const response = await axios.get('http://localhost:5000/api/assignments/671ddcdf6c540f39e13262', {
      headers: {
        'Authorization': `Bearer ${authToken}`
      },
      timeout: 5000
    });
    
    console.log('Server is responding!');
    console.log('Assignment title:', response.data.title);
    
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      console.log('❌ Server is not running on port 5000');
    } else if (error.response?.status === 401) {
      console.log('🔐 Server is running but authentication failed (expected)');
    } else {
      console.log('Server response:', error.message);
    }
  }
}

testSubmissionUpdate();