import React from 'react'
import ReactDOM from 'react-dom/client'
import { Toaster } from 'react-hot-toast'
import App from './App.jsx'
import './index.css'
import './utils/connectionTest.js' // Test server connection

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <Toaster
      position="top-right"
      reverseOrder={false}
      gutter={8}
      containerClassName=""
      containerStyle={{ zIndex: 2147483647, top: 12, right: 12 }}
      toastOptions={{
        // Define default options
        className: '',
        duration: 7000, // 7 seconds default
        style: {
          background: '#363636',
          color: '#fff',
          fontSize: '15px',
          padding: '16px 20px',
          borderRadius: '8px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
          maxWidth: '500px',
        },
        // Default options for specific types
        success: {
          duration: 5000, // 5 seconds for success
          style: {
            background: '#10b981',
            color: '#fff',
          },
        },
        error: {
          duration: 9000, // 9 seconds for errors by default
          style: {
            background: '#ef4444',
            color: '#fff',
            fontWeight: '500',
          },
        },
      }}
    />
  </React.StrictMode>,
)