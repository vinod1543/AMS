import express from 'express';
import morgan from 'morgan';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import assignmentRoutes from './routes/assignment.routes.js';
import submissionRoutes from './routes/submission.routes.js';
import chunkedUploadRoutes from './routes/chunkedUpload.routes.js';
import handwritingRoutes from './routes/handwriting.routes.js';
import aiDetectionRoutes from './routes/aiDetection.routes.js';
import gradingRoutes from './routes/grading.routes.js';
import errorHandler from './middleware/errorHandler.js';

dotenv.config();

const app = express();

// Enhanced CORS configuration - reflect requested headers to avoid preflight failures
const corsOptionsDelegate = function (req, callback) {
  const corsOptions = {
    origin: [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      process.env.CLIENT_URL || 'http://localhost:5173'
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    // Do NOT hardcode allowedHeaders; let cors reflect Access-Control-Request-Headers automatically
    exposedHeaders: ['Content-Range', 'X-Content-Range'],
    optionsSuccessStatus: 200,
    maxAge: 600
  };
  callback(null, corsOptions);
};

app.use(cors(corsOptionsDelegate));

// Handle preflight requests
app.options('*', cors());

app.use(morgan('dev'));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

app.get('/health', (req, res) => {
  res.json({ 
    ok: true, 
    timestamp: new Date().toISOString(),
    port: process.env.PORT || 5000,
    environment: process.env.NODE_ENV || 'development'
  });
});

// SIMPLE TEXT TEST - just to confirm JSON works
app.post('/simple-text-test', (req, res) => {
  console.log('📝 Simple text test hit:', {
    method: req.method,
    contentType: req.headers['content-type'],
    contentLength: req.headers['content-length']
  });
  
  let body = '';
  req.on('data', (chunk) => {
    body += chunk.toString();
  });
  
  req.on('end', () => {
    console.log('✅ Simple text test completed:', {
      bodyLength: body.length,
      isJSON: body.startsWith('{')
    });
    
    res.json({
      message: 'Simple text test successful',
      receivedLength: body.length,
      timestamp: new Date().toISOString()
    });
  });
  
  req.on('error', (err) => {
    console.error('❌ Simple text test error:', err);
    res.status(500).json({ message: 'Simple text test failed' });
  });
});

// BASE64 UPLOAD ENDPOINT - bypass FormData completely
app.post('/base64-upload', (req, res) => {
  console.log('📤 BASE64 UPLOAD TEST HIT!', {
    method: req.method,
    url: req.url,
    contentType: req.headers['content-type'],
    contentLength: req.headers['content-length'],
    timestamp: new Date().toISOString()
  });
  
  let body = '';
  
  req.on('data', (chunk) => {
    body += chunk.toString();
  });
  
  req.on('end', () => {
    try {
      const data = JSON.parse(body);
      console.log('✅ Base64 upload successful:', {
        assignmentId: data.assignmentId,
        fileName: data.fileName,
        fileSize: data.fileSize,
        hasFileData: !!data.fileData,
        fileDataLength: data.fileData?.length || 0
      });
      
      res.json({
        message: 'Base64 upload successful',
        assignmentId: data.assignmentId,
        fileName: data.fileName,
        fileSize: data.fileSize,
        receivedDataLength: data.fileData?.length || 0,
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      console.error('❌ Base64 upload parsing error:', err);
      res.status(400).json({ message: 'Invalid JSON data' });
    }
  });
  
  req.on('error', (err) => {
    console.error('❌ Base64 upload error:', err);
    res.status(500).json({ message: 'Base64 upload failed' });
  });
});

// RAW TEST ENDPOINT - bypass all middleware
app.post('/raw-upload-test', (req, res) => {
  console.log('🧪 RAW UPLOAD TEST HIT!', {
    method: req.method,
    url: req.url,
    contentType: req.headers['content-type'],
    contentLength: req.headers['content-length'],
    timestamp: new Date().toISOString()
  });
  
  let body = Buffer.alloc(0);
  let receivedBytes = 0;
  
  req.on('data', (chunk) => {
    body = Buffer.concat([body, chunk]);
    receivedBytes += chunk.length;
    
    if (receivedBytes % 100000 === 0) { // Log every 100KB
      console.log(`📈 Raw upload progress: ${receivedBytes} bytes received`);
    }
  });
  
  req.on('end', () => {
    console.log('✅ Raw upload completed:', {
      totalBytes: receivedBytes,
      bodyLength: body.length
    });
    
    res.json({
      message: 'Raw upload test successful',
      receivedBytes,
      contentType: req.headers['content-type'],
      timestamp: new Date().toISOString()
    });
  });
  
  req.on('error', (err) => {
    console.error('❌ Raw upload error:', err);
    res.status(500).json({ message: 'Raw upload failed' });
  });
});

// Add logging middleware for debugging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/assignments', assignmentRoutes);
app.use('/submissions', submissionRoutes);
app.use('/submissions', chunkedUploadRoutes);
app.use('/handwriting', handwritingRoutes);
app.use('/ai-detection', aiDetectionRoutes);
app.use('/grading', gradingRoutes);

// Also handle /api prefixed routes for when Vite proxy isn't working
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/submissions', chunkedUploadRoutes);
app.use('/api/handwriting', handwritingRoutes);
app.use('/api/ai-detection', aiDetectionRoutes);
app.use('/api/grading', gradingRoutes);

app.use(errorHandler);

export default app;
