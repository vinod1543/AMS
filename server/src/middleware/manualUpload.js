import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import busboy from 'busboy';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Busboy-based multipart parser (more reliable than our custom implementation)
export function parseMultipartManually(req, res, next) {
  console.log('🔧 Starting busboy multipart parsing...');
  
  if (!req.headers['content-type'] || !req.headers['content-type'].includes('multipart/form-data')) {
    console.log('📄 Not multipart data, passing through...');
    return next();
  }

  const bb = busboy({ 
    headers: req.headers,
    limits: {
      fileSize: 50 * 1024 * 1024, // 50MB limit
      files: 1,
      fields: 10
    }
  });

  req.body = {};
  req.file = null;
  
  let fileBuffer = null;
  let fileInfo = null;

  // Handle file uploads
  bb.on('file', (fieldname, file, info) => {
    console.log('📁 File upload started:', {
      fieldname,
      filename: info.filename,
      mimetype: info.mimeType
    });
    
    fileInfo = {
      fieldname,
      originalname: info.filename,
      mimetype: info.mimeType
    };
    
    const chunks = [];
    
    file.on('data', (chunk) => {
      chunks.push(chunk);
    });
    
    file.on('end', () => {
      fileBuffer = Buffer.concat(chunks);
      console.log('📁 File upload completed, size:', fileBuffer.length);
    });
    
    file.on('error', (err) => {
      console.error('❌ File upload error:', err);
    });
  });

  // Handle text fields
  bb.on('field', (fieldname, value) => {
    console.log('📝 Text field received:', fieldname, '=', value);
    req.body[fieldname] = value;
  });

  // Handle completion
  bb.on('finish', () => {
    console.log('✅ Busboy parsing complete');
    
    if (fileBuffer && fileInfo) {
      req.file = {
        ...fileInfo,
        buffer: fileBuffer,
        size: fileBuffer.length
      };
      console.log('📁 File attached to request:', req.file.originalname, req.file.size, 'bytes');
    }
    
    console.log('📝 Body fields:', Object.keys(req.body));
    next();
  });

  // Handle errors
  bb.on('error', (err) => {
    console.error('❌ Busboy parsing error:', err);
    if (!res.headersSent) {
      res.status(400).json({ message: 'Failed to parse multipart data: ' + err.message });
    }
  });

  // Pipe the request to busboy
  req.pipe(bb);
}

