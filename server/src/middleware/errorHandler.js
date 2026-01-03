export default function errorHandler(err, req, res, next) {
  console.error('Error Handler:', err);
  
  if (res.headersSent) return next(err);
  
  // Handle multer errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ 
      message: 'File too large. Maximum size is 10MB.' 
    });
  }
  
  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ 
      message: 'Unexpected file field.' 
    });
  }
  
  // Handle custom multer errors (file type validation)
  if (err.message && err.message.includes('Invalid file type')) {
    return res.status(400).json({ 
      message: err.message 
    });
  }
  
  // Handle validation errors
  if (err.name === 'ValidationError') {
    return res.status(400).json({ 
      message: 'Validation error', 
      details: err.message 
    });
  }
  
  // Handle MongoDB errors
  if (err.name === 'MongoError' || err.name === 'MongoServerError') {
    return res.status(500).json({ 
      message: 'Database error occurred' 
    });
  }
  
  // Default error
  res.status(err.status || 500).json({ 
    message: err.message || 'Server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
}
