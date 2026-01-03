import express, { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { auth } from '../middleware/auth.js';
import { uploadAssignment } from '../middleware/upload.js';
import { parseMultipartManually } from '../middleware/manualUpload.js';
import { parseFormData } from '../middleware/formidableUpload.js';
import Submission from '../models/Submission.js';
import Assignment from '../models/Assignment.js';
import aiDetectionService from '../services/aiDetectionService.js';
import textExtractionService from '../utils/textExtraction.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import { 
  gradeSubmission, 
  listSubmissionsByAssignment, 
  mySubmissions, 
  submitAssignment, 
  downloadFile, 
  viewFile,
  validateGrade, 
  validateListByAssignment, 
  validateSubmit, 
  validateDownload, 
  validateViewFile 
} from '../controllers/submission.controller.js';

const router = Router();

// Middleware to handle multer errors
const handleUploadError = (error, req, res, next) => {
  console.log('Upload error occurred:', error);
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'File too large. Maximum size is 10MB.' });
    }
    console.log('Multer error code:', error.code);
    return res.status(400).json({ message: `Upload error: ${error.message}` });
  }
  if (error && error.message && error.message.includes('Invalid file type')) {
    return res.status(400).json({ message: error.message });
  }
  if (error) {
    console.log('Non-multer upload error:', error);
    return res.status(500).json({ message: 'File upload failed' });
  }
  next();
};

// Debug middleware to track requests
const debugSubmission = (req, res, next) => {
  const requestId = Date.now() + '_' + Math.random().toString(36).substr(2, 5);
  req.requestId = requestId;
  
  console.log('🔍 Submission request received:', {
    requestId,
    method: req.method,
    path: req.path,
    assignmentId: req.params.assignmentId,
    hasFile: !!req.file,
    userId: req.user?.id,
    contentType: req.headers['content-type'],
    contentLength: req.headers['content-length'],
    userAgent: req.headers['user-agent']?.substring(0, 50),
    timestamp: new Date().toISOString()
  });
  
  // Set response timeout
  res.setTimeout(5 * 60 * 1000, () => {
    console.error(`⏰ Request ${requestId} timed out`);
    if (!res.headersSent) {
      res.status(408).json({ message: 'Request timeout' });
    }
  });
  
  next();
};

// Test endpoint to verify server is responding
router.get('/test', (req, res) => {
  res.json({ message: 'Submission routes working', timestamp: new Date().toISOString() });
});

// Test POST endpoint without file upload
router.post('/test-post/:assignmentId', auth(['student']), (req, res) => {
  console.log('Test POST received for assignment:', req.params.assignmentId);
  res.json({ 
    message: 'Test POST successful', 
    assignmentId: req.params.assignmentId,
    userId: req.user.id,
    timestamp: new Date().toISOString() 
  });
});

// Test with just validation (no file upload)
router.post('/test-validation/:assignmentId', auth(['student']), validateSubmit, (req, res) => {
  console.log('Test validation passed for assignment:', req.params.assignmentId);
  res.json({ 
    message: 'Validation test successful', 
    assignmentId: req.params.assignmentId,
    userId: req.user.id,
    timestamp: new Date().toISOString() 
  });
});

// EMERGENCY TEST ROUTE: Raw request handling (no middleware)
router.post('/raw-test/:assignmentId', auth(['student']), (req, res) => {
  console.log('🚨 RAW TEST ROUTE HIT!');
  console.log('Headers:', req.headers);
  console.log('Content-Type:', req.headers['content-type']);
  
  let body = '';
  req.on('data', chunk => {
    body += chunk.toString();
    console.log('Received chunk, total length:', body.length);
  });
  
  req.on('end', () => {
    console.log('✅ Request completed, total body length:', body.length);
    res.json({ 
      message: 'Raw test successful', 
      bodyLength: body.length,
      contentType: req.headers['content-type']
    });
  });
  
  req.on('error', (err) => {
    console.error('❌ Raw test error:', err);
    res.status(500).json({ message: 'Raw test failed' });
  });
});

// TEST: Simple endpoint to test route accessibility
router.post('/formidable-test/:assignmentId', auth(['student']), (req, res) => {
  console.log('🧪 Formidable test route hit!', {
    assignmentId: req.params.assignmentId,
    userId: req.user?.id,
    timestamp: new Date().toISOString()
  });
  res.json({ 
    message: 'Formidable route accessible', 
    assignmentId: req.params.assignmentId,
    userId: req.user?.id,
    timestamp: new Date().toISOString() 
  });
});

// DIRECT TEST: Bypass all middleware except auth
router.post('/direct-test/:assignmentId', auth(['student']), (req, res) => {
  console.log('🎯 Direct test route hit - bypassing all upload middleware!');
  res.json({ 
    message: 'Direct route works', 
    assignmentId: req.params.assignmentId,
    timestamp: new Date().toISOString() 
  });
});

// SIMPLE UPLOAD: Use basic multipart handling
router.post('/simple-upload/:assignmentId', auth(['student']), (req, res) => {
  console.log('📤 Simple upload route hit!');
  
  let body = '';
  let receivedBytes = 0;
  const contentLength = parseInt(req.headers['content-length'] || '0');
  
  console.log('📊 Upload started:', {
    contentLength,
    contentType: req.headers['content-type']
  });
  
  req.on('data', (chunk) => {
    body += chunk.toString('binary');
    receivedBytes += chunk.length;
    
    if (contentLength > 0) {
      const progress = Math.round((receivedBytes / contentLength) * 100);
      if (receivedBytes % 100000 === 0 || progress % 10 === 0) { // Log every 100KB or 10%
        console.log(`📈 Upload progress: ${progress}% (${receivedBytes}/${contentLength} bytes)`);
      }
    }
  });
  
  req.on('end', () => {
    console.log('✅ Upload completed:', {
      totalBytes: receivedBytes,
      bodyLength: body.length
    });
    
    // For now, just respond with success
    res.json({
      message: 'Simple upload successful',
      assignmentId: req.params.assignmentId,
      receivedBytes,
      timestamp: new Date().toISOString()
    });
  });
  
  req.on('error', (err) => {
    console.error('❌ Simple upload error:', err);
    if (!res.headersSent) {
      res.status(500).json({ message: 'Upload failed' });
    }
  });
  
  req.on('aborted', () => {
    console.log('⚠️ Simple upload aborted by client');
  });
});

// EMERGENCY MULTER: Simple multer configuration
const emergencyStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads');
    console.log('💾 Multer destination:', uploadDir);
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    const filename = `${timestamp}_${safeName}`;
    console.log('📝 Multer filename:', filename);
    cb(null, filename);
  }
});

const emergencyUpload = multer({
  storage: emergencyStorage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB
    files: 1
  },
  fileFilter: (req, file, cb) => {
    console.log('🔍 Multer file filter:', {
      originalname: file.originalname,
      mimetype: file.mimetype
    });
    cb(null, true);
  }
});

// EMERGENCY ROUTE: Use simple multer
router.post('/emergency/:assignmentId', auth(['student']), (req, res, next) => {
  console.log('🚨 Emergency multer route hit!');
  next();
}, emergencyUpload.single('file'), (req, res) => {
  console.log('✅ Emergency multer upload successful!', {
    file: req.file ? {
      originalname: req.file.originalname,
      filename: req.file.filename,
      size: req.file.size
    } : null,
    body: req.body
  });
  
  res.json({
    message: 'Emergency multer upload successful',
    file: req.file ? {
      originalname: req.file.originalname,
      filename: req.file.filename,
      size: req.file.size
    } : null,
    assignmentId: req.params.assignmentId,
    timestamp: new Date().toISOString()
  });
});

// RAW BINARY UPLOAD - bypasses FormData entirely
router.post('/raw-binary/:assignmentId', auth(['student']), express.raw({ limit: '50mb', type: '*/*' }), async (req, res) => {
  try {
    console.log('🔥 RAW BINARY upload endpoint called');
    console.log('Assignment ID:', req.params.assignmentId);
    console.log('User ID:', req.user?.id);
    console.log('Content-Type:', req.headers['content-type']);
    console.log('Content-Length:', req.headers['content-length']);
    console.log('Body type:', typeof req.body);
    console.log('Body is Buffer:', Buffer.isBuffer(req.body));
    console.log('Body length:', req.body ? req.body.length : 'No body');
    
    if (req.body && req.body.length > 0) {
      console.log('✅ Successfully received binary data!');
      
      // Derive original filename and metadata from headers
      const originalNameHeader = req.headers['x-filename'] || 'upload.bin';
      let originalNameRaw = originalNameHeader.toString();
      let originalName;
      try {
        originalName = decodeURIComponent(originalNameRaw);
      } catch (_) {
        originalName = originalNameRaw;
      }
      const safeOriginal = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const fileType = req.headers['x-original-type'] || 'application/octet-stream';
      const fileSizeHeader = parseInt(req.headers['x-file-size'] || req.body.length.toString(), 10);

      // Build structured storage path per assignment and student for teacher access
      const { assignmentId } = req.params;
      const studentId = req.user?.id;
      const baseUploads = path.join(__dirname, '../../uploads');
      const destDir = path.join(baseUploads, 'assignments', assignmentId, String(studentId));
      if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
      }
      const timestamp = Date.now();
      const filename = `${timestamp}_${safeOriginal}`;
      const filepath = path.join(destDir, filename);
      
      // Write the binary data to file
      fs.writeFileSync(filepath, req.body);
      
      console.log('📁 File saved:', filepath);

      // Upsert submission record so teacher can see the file
      try {
        // Optional: validate assignment and due date
        const assignment = await Assignment.findById(assignmentId);
        if (!assignment) {
          console.warn('Assignment not found while saving raw upload, proceeding to store file only');
        }

        // Remove old file if replacing
        const existing = await Submission.findOne({ assignmentId, studentId });
        if (existing?.filePath && existing.filePath !== filepath) {
          try {
            if (fs.existsSync(existing.filePath)) {
              fs.unlinkSync(existing.filePath);
              console.log('🗑️ Removed old submission file:', existing.filePath);
            }
          } catch (cleanupErr) {
            console.warn('⚠️ Failed to remove old submission file:', cleanupErr.message);
          }
        }

        const sub = await Submission.findOneAndUpdate(
          { assignmentId, studentId },
          {
            assignmentId,
            studentId,
            fileName: safeOriginal,
            filePath: filepath,
            fileSize: fileSizeHeader || req.body.length,
            fileType: fileType,
            status: 'submitted',
            submittedAt: new Date()
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        console.log('✅ Submission upserted for raw upload:', {
          id: sub._id,
          fileName: sub.fileName,
          filePath: sub.filePath
        });

        // Kick off AI analysis asynchronously for the uploaded file
        setImmediate(async () => {
          try {
            console.log('🤖 Starting AI analysis for raw upload submission', sub._id);
            const textData = await textExtractionService.extractText(filepath, safeOriginal);
            if (textData.text && textData.text.trim().length >= 1) {
              const ai = await aiDetectionService.analyzeText(textData.text);
              await Submission.findByIdAndUpdate(sub._id, {
                aiPercentage: ai.aiPercentage,
                aiConfidence: ai.confidence,
                aiAnalyzedAt: new Date(),
                aiMetadata: {
                  category: ai.category,
                  riskLevel: ai.riskLevel,
                  extractionMethod: textData.extractionMethod,
                  wordCount: textData.wordCount,
                  modelUsed: ai.modelUsed,
                  analyzedAt: new Date()
                }
              });
              console.log('✅ AI analysis saved for submission', sub._id);
            } else {
              console.log('⚠️ No text extracted for AI analysis (raw upload)');
            }
          } catch (aiErr) {
            console.error('❌ AI analysis failed for raw upload submission', aiErr);
          }
        });

        return res.json({
          success: true,
          message: 'RAW BINARY upload successful!',
          receivedBytes: req.body.length,
          filename: filename,
          filepath: filepath,
          submissionId: sub._id
        });
      } catch (dbErr) {
        console.error('❌ Failed to upsert submission for raw upload:', dbErr);
        // Still return success for file receipt to avoid data loss, but indicate DB failure
        return res.status(207).json({
          success: true,
          message: 'File saved, but failed to link to submission',
          receivedBytes: req.body.length,
          filename: filename,
          filepath: filepath,
          dbError: dbErr.message
        });
      }
    } else {
      console.log('❌ No binary data received');
      res.status(400).json({ error: 'No file data received' });
    }
  } catch (error) {
    console.error('Raw binary endpoint error:', error);
    res.status(500).json({ error: error.message });
  }
});

// RAW CHUNK UPLOAD - for bulletproof chunked uploads
router.post('/raw-chunk/:assignmentId', auth(['student']), express.raw({ limit: '10mb', type: '*/*' }), async (req, res) => {
  try {
    console.log('🔥 RAW CHUNK upload endpoint called');
    const uploadId = req.headers['x-upload-id'];
    const chunkIndex = parseInt(req.headers['x-chunk-index']);
    const totalChunks = parseInt(req.headers['x-total-chunks']);
    const filename = decodeURIComponent(req.headers['x-filename']);
    
    console.log(`📦 Chunk ${chunkIndex + 1}/${totalChunks} for upload ${uploadId}`);
    
    if (req.body && req.body.length > 0) {
      // Create chunks directory
      const chunksDir = path.join(__dirname, '../../uploads/chunks', uploadId);
      if (!fs.existsSync(chunksDir)) {
        fs.mkdirSync(chunksDir, { recursive: true });
      }
      
      // Save chunk
      const chunkPath = path.join(chunksDir, `chunk_${chunkIndex}`);
      fs.writeFileSync(chunkPath, req.body);
      
      console.log(`✅ Chunk ${chunkIndex + 1} saved: ${req.body.length} bytes`);
      
      res.json({ 
        success: true, 
        chunkIndex,
        receivedBytes: req.body.length 
      });
    } else {
      res.status(400).json({ error: 'No chunk data received' });
    }
  } catch (error) {
    console.error('Raw chunk endpoint error:', error);
    res.status(500).json({ error: error.message });
  }
});

// FINALIZE CHUNKS - combine all chunks into final file
router.post('/finalize-chunks/:assignmentId', auth(['student']), async (req, res) => {
  try {
    console.log('🎯 Finalizing chunked upload');
    const { uploadId, filename, originalType, fileSize, totalChunks } = req.body;
    
    const chunksDir = path.join(__dirname, '../../uploads/chunks', uploadId);
    const finalFilename = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}_${filename}`;
    const finalPath = path.join(__dirname, '../../uploads', finalFilename);
    
    // Combine all chunks
    const writeStream = fs.createWriteStream(finalPath);
    
    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = path.join(chunksDir, `chunk_${i}`);
      if (fs.existsSync(chunkPath)) {
        const chunkData = fs.readFileSync(chunkPath);
        writeStream.write(chunkData);
      } else {
        throw new Error(`Missing chunk ${i}`);
      }
    }
    
    writeStream.end();
    
    // Clean up chunk files
    fs.rmSync(chunksDir, { recursive: true, force: true });
    
  console.log('🎉 Chunked upload finalized:', finalPath);

    // Upsert submission to attach the finalized file
    try {
      const { assignmentId } = req.params;
      const studentId = req.user?.id;
      const safeOriginal = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      const size = fs.statSync(finalPath).size;

      // Remove old file if replacing
      const existing = await Submission.findOne({ assignmentId, studentId });
      if (existing?.filePath && existing.filePath !== finalPath) {
        try {
          if (fs.existsSync(existing.filePath)) {
            fs.unlinkSync(existing.filePath);
            console.log('🗑️ Removed old submission file:', existing.filePath);
          }
        } catch (cleanupErr) {
          console.warn('⚠️ Failed to remove old submission file:', cleanupErr.message);
        }
      }

      const sub = await Submission.findOneAndUpdate(
        { assignmentId, studentId },
        {
          assignmentId,
          studentId,
          fileName: safeOriginal,
          filePath: finalPath,
          fileSize: size,
          // best-effort MIME; could be improved by inferring from extension
          fileType: req.headers['content-type'] || 'application/octet-stream',
          status: 'submitted',
          submittedAt: new Date()
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      // Kick off AI analysis asynchronously for the finalized file
      setImmediate(async () => {
        try {
          console.log('🤖 Starting AI analysis for finalized chunked upload', sub._id);
          const textData = await textExtractionService.extractText(finalPath, safeOriginal);
          if (textData.text && textData.text.trim().length >= 1) {
            const ai = await aiDetectionService.analyzeText(textData.text);
            await Submission.findByIdAndUpdate(sub._id, {
              aiPercentage: ai.aiPercentage,
              aiConfidence: ai.confidence,
              aiAnalyzedAt: new Date(),
              aiMetadata: {
                category: ai.category,
                riskLevel: ai.riskLevel,
                extractionMethod: textData.extractionMethod,
                wordCount: textData.wordCount,
                modelUsed: ai.modelUsed,
                analyzedAt: new Date()
              }
            });
            console.log('✅ AI analysis saved for submission', sub._id);
          } else {
            console.log('⚠️ No text extracted for AI analysis (finalize chunks)');
          }
        } catch (aiErr) {
          console.error('❌ AI analysis failed for finalized chunks', aiErr);
        }
      });

      return res.json({
        success: true,
        message: 'Chunked upload completed successfully',
        filename: finalFilename,
        originalFilename: filename,
        fileSize: size,
        submissionId: sub._id
      });
    } catch (dbErr) {
      console.error('❌ Failed to link finalized chunks to submission:', dbErr);
      return res.status(207).json({
        success: true,
        message: 'Chunks finalized, but failed to link to submission',
        filename: finalFilename,
        originalFilename: filename,
        fileSize: fs.statSync(finalPath).size,
        dbError: dbErr.message
      });
    }
    
  } catch (error) {
    console.error('Finalize chunks error:', error);
    res.status(500).json({ error: error.message });
  }
});

// BASE64 SUBMISSION ENDPOINT - bypasses FormData blocking
router.post('/base64/:assignmentId', auth(['student']), debugSubmission, async (req, res) => {
  console.log('🎯 BASE64 SUBMISSION ENDPOINT HIT!', {
    assignmentId: req.params.assignmentId,
    userId: req.user?.id,
    contentLength: req.headers['content-length'],
    timestamp: new Date().toISOString()
  });
  
  try {
    const { fileName, fileSize, fileType, fileData, contentText } = req.body;
    const { assignmentId } = req.params;
    
    if (!fileData && !contentText) {
      return res.status(400).json({ message: 'No file data or content text provided' });
    }
    
    // Convert base64 back to buffer and save as file
    if (fileData) {
      const fileBuffer = Buffer.from(fileData, 'base64');
      const uploadDir = path.join(__dirname, '../../uploads');
      const timestamp = Date.now();
      const safeName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
      const newFileName = `${timestamp}_${safeName}`;
      const filePath = path.join(uploadDir, newFileName);
      
      // Ensure upload directory exists
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      
      // Write file
      fs.writeFileSync(filePath, fileBuffer);
      
      console.log('✅ Base64 file saved:', {
        originalName: fileName,
        savedAs: newFileName,
        size: fileBuffer.length,
        path: filePath
      });
      
      // Set up req.file to match formidable format
      req.file = {
        fieldname: 'file',
        originalname: fileName,
        filename: newFileName,
        path: filePath,
        size: fileBuffer.length,
        mimetype: fileType
      };
    }
    
    // Set up req.body for submission controller
    if (contentText) {
      req.body.contentText = contentText;
    }
    
    // Call the existing submission controller
    return submitAssignment(req, res);
    
  } catch (error) {
    console.error('❌ Base64 submission error:', error);
    return res.status(500).json({ message: 'Base64 submission failed: ' + error.message });
  }
});

// WORKING SOLUTION: Formidable-based upload (fuck Multer!)
router.post('/formidable/:assignmentId', auth(['student']), debugSubmission, parseFormData, validateSubmit, submitAssignment);

// NEW: Manual file upload route (bypasses Multer completely)
router.post('/manual-upload/:assignmentId', auth(['student']), debugSubmission, parseMultipartManually, validateSubmit, submitAssignment);

// Temporary route completely bypassing file upload
router.post('/no-file/:assignmentId', auth(['student']), debugSubmission, validateSubmit, submitAssignment);

// Temporary route completely bypassing Multer for file uploads
router.post('/manual/:assignmentId', auth(['student']), debugSubmission, (req, res, next) => {
  console.log('📤 Manual upload route - bypassing Multer completely');
  
  let body = '';
  req.setEncoding('utf8');
  
  req.on('data', chunk => {
    body += chunk;
  });
  
  req.on('end', () => {
    console.log('📦 Raw body received, length:', body.length);
    
    // For now, just create a text-only submission
    req.body = { contentText: 'Manual upload test - file handling bypassed' };
    req.file = null;
    
    next();
  });
  
  req.on('error', (err) => {
    console.error('❌ Manual upload error:', err);
    res.status(500).json({ message: 'Upload failed' });
  });
}, validateSubmit, submitAssignment);

// MAIN ROUTE: Ultra-simple Multer configuration
router.post('/:assignmentId', auth(['student']), debugSubmission, uploadAssignment, validateSubmit, submitAssignment);
router.get('/by-assignment/:assignmentId', auth(['teacher']), validateListByAssignment, listSubmissionsByAssignment);
router.get('/me', auth(['student']), mySubmissions);
router.get('/view/:id', validateViewFile, viewFile);
router.get('/download/:id', auth(['student', 'teacher']), validateDownload, downloadFile);
router.patch('/item/:id/grade', auth(['teacher']), validateGrade, gradeSubmission);

export default router;
