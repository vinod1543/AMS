import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import multer from 'multer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const router = Router();

// Temporary storage for chunks
const chunkStorage = new Map();

// Simple multer for small chunks
const chunkUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 128 * 1024 } // 128KB max per chunk
});

// Initialize chunked upload
router.post('/chunk-init', auth(['student']), (req, res) => {
  const { assignmentId, fileName, fileSize, totalChunks, uploadId, contentText } = req.body;
  
  console.log('🚀 Initializing chunked upload:', {
    uploadId, fileName, fileSize, totalChunks
  });
  
  chunkStorage.set(uploadId, {
    assignmentId,
    fileName,
    fileSize,
    totalChunks,
    contentText,
    chunks: new Array(totalChunks).fill(null),
    userId: req.user.id
  });
  
  res.json({ success: true, uploadId });
});

// Upload individual chunk
router.post('/chunk-upload', auth(['student']), chunkUpload.single('chunk'), (req, res) => {
  const { chunkIndex, uploadId, assignmentId } = req.body;
  const chunk = req.file;
  
  if (!chunk) {
    return res.status(400).json({ message: 'No chunk data' });
  }
  
  const uploadData = chunkStorage.get(uploadId);
  if (!uploadData) {
    return res.status(400).json({ message: 'Invalid upload ID' });
  }
  
  console.log(`📦 Received chunk ${parseInt(chunkIndex) + 1}/${uploadData.totalChunks}`);
  
  // Store chunk
  uploadData.chunks[parseInt(chunkIndex)] = chunk.buffer;
  
  res.json({ success: true, chunkIndex: parseInt(chunkIndex) });
});

// Finalize upload and create submission
router.post('/chunk-finalize', auth(['student']), async (req, res) => {
  const { uploadId, assignmentId } = req.body;
  
  const uploadData = chunkStorage.get(uploadId);
  if (!uploadData) {
    return res.status(400).json({ message: 'Invalid upload ID' });
  }
  
  try {
    console.log('🔗 Finalizing chunked upload...');
    
    // Combine all chunks
    const fileBuffer = Buffer.concat(uploadData.chunks);
    
    // Save to disk
    const uploadDir = path.join(__dirname, '../../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    
    const timestamp = Date.now();
    const ext = path.extname(uploadData.fileName);
    const safeName = path.basename(uploadData.fileName, ext).replace(/[^a-zA-Z0-9]/g, '_');
    const filename = `${timestamp}_${safeName}${ext}`;
    const filePath = path.join(uploadDir, filename);
    
    fs.writeFileSync(filePath, fileBuffer);
    
    console.log('💾 File saved:', filePath);
    
    // Create submission using existing controller
    const { submitAssignment } = await import('../controllers/submission.controller.js');
    
    // Mock req object for submission controller
    const mockReq = {
      user: { id: uploadData.userId },
      params: { assignmentId },
      body: { contentText: uploadData.contentText || '' },
      file: {
        originalname: uploadData.fileName,
        filename: filename,
        path: filePath,
        size: fileBuffer.length,
        mimetype: 'application/octet-stream'
      }
    };
    
    // Call submission controller
    await new Promise((resolve, reject) => {
      submitAssignment(mockReq, {
        json: (data) => {
          if (data.message && data.message.includes('success')) {
            resolve(data);
          } else {
            reject(new Error(data.message || 'Submission failed'));
          }
        },
        status: (code) => ({
          json: (data) => {
            if (code === 200 || code === 201) {
              resolve(data);
            } else {
              reject(new Error(data.message || 'Submission failed'));
            }
          }
        })
      }, (error) => {
        if (error) reject(error);
        else resolve();
      });
    });
    
    // Clean up
    chunkStorage.delete(uploadId);
    
    console.log('✅ Chunked upload completed successfully!');
    res.json({ 
      success: true, 
      message: 'File uploaded and submission created successfully',
      fileName: uploadData.fileName
    });
    
  } catch (error) {
    console.error('❌ Chunked upload finalization failed:', error);
    chunkStorage.delete(uploadId);
    res.status(500).json({ message: 'Upload finalization failed: ' + error.message });
  }
});

export default router;