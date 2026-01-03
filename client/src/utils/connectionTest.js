// Utility to test server connection
export const testServerConnection = async () => {
  const endpoint = 'http://localhost:5000/health';
  
  try {
    const response = await fetch(endpoint);
    const data = await response.json();
    console.log('✅ Server connection successful:', data);
    return { success: true, endpoint, data };
  } catch (error) {
    console.error('❌ Server connection failed:', error.message);
    console.error('Make sure your server is running on http://localhost:5000');
    return { success: false, error: error.message };
  }
};

// Test connection on app load
if (import.meta.env.DEV) {
  setTimeout(() => {
    testServerConnection();
  }, 1000);
}