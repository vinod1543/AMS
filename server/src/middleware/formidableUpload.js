import formidable from 'formidable';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function parseFormData(req, res, next) {
  console.log('🚀 Formidable parser started - Request:', {
    method: req.method,
    url: req.url,
    contentType: req.headers['content-type'],
    contentLength: req.headers['content-length'],
    authorization: req.headers.authorization ? 'Bearer ***' : 'None',
    timestamp: new Date().toISOString()
  });

  // Add immediate response to test if middleware is reached
  console.log('✅ Formidable middleware reached successfully');

  // Define uploadDir outside the try block so it's accessible
  const uploadDir = path.join(__dirname, '../../uploads');
  
  try {
    if (!fs.existsSync(uploadDir)) {
      console.log('📁 Creating upload directory:', uploadDir);
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    console.log('📁 Upload directory ready:', uploadDir);
  } catch (dirError) {
    console.error('❌ Failed to create upload directory:', dirError);
    return res.status(500).json({ message: 'Failed to prepare upload directory' });
  }

  // Set shorter timeout to prevent hanging
  req.setTimeout(60 * 1000, () => { // 1 minute timeout
    console.error('⏰ Request timeout in formidable middleware');
    if (!res.headersSent) {
      res.status(408).json({ message: 'Upload timeout' });
    }
  });
  
  res.setTimeout(60 * 1000, () => {
    console.error('⏰ Response timeout in formidable middleware');
  });

  console.log('🔧 Creating formidable form...');
  
  let form;
  try {
    form = formidable({
      uploadDir: uploadDir,
      keepExtensions: true,
      maxFileSize: 50 * 1024 * 1024, // 50MB
      allowEmptyFiles: false,
      multiples: false, // Disable multiple file uploads
      filename: (name, ext, part) => {
        const timestamp = Date.now();
        const safeName = part.originalFilename?.replace(/[^a-zA-Z0-9.-]/g, '_') || 'file';
        console.log('📝 Generating filename:', `${timestamp}_${safeName}`);
        return `${timestamp}_${safeName}`;
      }
    });
    console.log('✅ Formidable form created successfully');
  } catch (formError) {
    console.error('❌ Failed to create formidable form:', formError);
    return res.status(500).json({ message: 'Failed to initialize upload handler' });
  }

  // Handle request abort
  req.on('aborted', () => {
    console.log('⚠️ Client aborted the upload request');
  });

  req.on('close', () => {
    console.log('🔌 Client closed the connection');
  });

  // Add error handler for the form
  form.on('error', (err) => {
    console.error('❌ Formidable form error:', {
      message: err.message,
      code: err.code,
      stack: err.stack,
      timestamp: new Date().toISOString()
    });
    
    // Don't send error response for aborted requests
    if (err.code === 1002 && err.message === 'Request aborted') {
      console.log('🚫 Request was aborted by client, not sending error response');
      return;
    }
    
    if (!res.headersSent) {
      res.status(400).json({ message: 'Upload failed: ' + err.message });
    }
  });

  form.on('progress', (bytesReceived, bytesExpected) => {
    const percent = Math.round((bytesReceived / bytesExpected) * 100);
    console.log(`📈 Upload progress: ${percent}% (${bytesReceived}/${bytesExpected} bytes)`);
  });

  form.on('fileBegin', (name, file) => {
    console.log('📁 File upload started:', {
      fieldName: name,
      originalFilename: file.originalFilename,
      filepath: file.filepath
    });
  });

  form.on('file', (name, file) => {
    console.log('📁 File upload completed:', {
      fieldName: name,
      originalFilename: file.originalFilename,
      size: file.size,
      filepath: file.filepath
    });
  });

  console.log('🚀 Starting form.parse()...');
  form.parse(req, (err, fields, files) => {
    if (err) {
      console.error('❌ Formidable parsing error:', {
        error: err.message,
        code: err.code,
        statusCode: err.statusCode,
        timestamp: new Date().toISOString()
      });
      
      if (!res.headersSent) {
        return res.status(400).json({ message: 'Upload failed: ' + err.message });
      }
      return;
    }

    console.log('✅ Formidable parsing successful!', {
      fieldsCount: Object.keys(fields).length,
      filesCount: Object.keys(files).length,
      timestamp: new Date().toISOString()
    });
    
    // Process fields
    req.body = {};
    for (const [key, value] of Object.entries(fields)) {
      req.body[key] = Array.isArray(value) ? value[0] : value;
    }
    
    // Process file
    req.file = null;
    if (files.file) {
      const file = Array.isArray(files.file) ? files.file[0] : files.file;
      
      console.log('📁 File processed:', {
        originalname: file.originalFilename,
        filename: path.basename(file.filepath),
        size: file.size,
        path: file.filepath,
        mimetype: file.mimetype
      });
      
      req.file = {
        fieldname: 'file',
        originalname: file.originalFilename,
        filename: path.basename(file.filepath),
        path: file.filepath,
        size: file.size,
        mimetype: file.mimetype
      };
    }
    
    console.log('📝 Body fields:', Object.keys(req.body));
    console.log('📁 Has file:', !!req.file);
    
    next();
  });
}