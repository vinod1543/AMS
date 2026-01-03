// THE BEST FUCKING WAY TO UPLOAD FILES
// This bypasses all the FormData bullshit and uses raw XMLHttpRequest

const API_BASE = 'http://localhost:5000/api';

export const bulletproofFileUpload = (file, assignmentId, token) => {
  return new Promise((resolve, reject) => {
    console.log('🚀 BULLETPROOF UPLOAD STARTING:', file.name);
    
    const xhr = new XMLHttpRequest();
    
    // Track upload progress
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        const percentComplete = Math.round((e.loaded / e.total) * 100);
        console.log(`📤 Upload progress: ${percentComplete}% (${e.loaded}/${e.total} bytes)`);
      }
    });
    
    // Handle successful completion
    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const result = JSON.parse(xhr.responseText);
          console.log('🎉 BULLETPROOF UPLOAD SUCCESS!', result);
          resolve(result);
        } catch (e) {
          console.log('🎉 BULLETPROOF UPLOAD SUCCESS! (non-JSON response)');
          resolve({ success: true, response: xhr.responseText });
        }
      } else {
        console.error('❌ Bulletproof upload failed:', xhr.status, xhr.statusText, xhr.responseText);
        reject(new Error(`Upload failed: ${xhr.status} ${xhr.statusText}`));
      }
    });
    
    // Handle network errors
    xhr.addEventListener('error', () => {
      console.error('❌ Bulletproof upload network error');
      reject(new Error('Network error during upload'));
    });
    
    // Handle timeout
    xhr.addEventListener('timeout', () => {
      console.error('❌ Bulletproof upload timeout');
      reject(new Error('Upload timeout'));
    });
    
    // Configure the request
  xhr.open('POST', `${API_BASE}/submissions/raw-binary/${assignmentId}`, true);
    xhr.timeout = 120000; // 2 minute timeout for large files
    
    // Set headers
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.setRequestHeader('X-Filename', encodeURIComponent(file.name));
    xhr.setRequestHeader('X-Original-Type', file.type);
    xhr.setRequestHeader('X-File-Size', file.size.toString());
    xhr.setRequestHeader('X-Last-Modified', file.lastModified.toString());
    
    // Send the raw file - no FormData, no bullshit
    console.log(`📤 Sending raw file: ${file.name} (${file.size} bytes)`);
    xhr.send(file);
  });
};

// Alternative approach using Blob slicing for very large files
export const bulletproofChunkedUpload = async (file, assignmentId, token, chunkSize = 1024 * 1024) => {
  console.log('🔥 BULLETPROOF CHUNKED UPLOAD:', file.name);
  
  const totalChunks = Math.ceil(file.size / chunkSize);
  const uploadId = Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  
  console.log(`📦 Splitting into ${totalChunks} chunks of ${chunkSize} bytes each`);
  
  for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
    const start = chunkIndex * chunkSize;
    const end = Math.min(start + chunkSize, file.size);
    const chunk = file.slice(start, end);
    
    console.log(`📤 Uploading chunk ${chunkIndex + 1}/${totalChunks} (${start}-${end})`);
    
    try {
      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        
        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            console.log(`✅ Chunk ${chunkIndex + 1} uploaded successfully`);
            resolve();
          } else {
            reject(new Error(`Chunk ${chunkIndex + 1} failed: ${xhr.status}`));
          }
        });
        
        xhr.addEventListener('error', () => {
          reject(new Error(`Chunk ${chunkIndex + 1} network error`));
        });
        
  xhr.open('POST', `${API_BASE}/submissions/raw-chunk/${assignmentId}`, true);
        xhr.timeout = 60000;
        
        if (token) {
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        }
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.setRequestHeader('X-Upload-Id', uploadId);
        xhr.setRequestHeader('X-Chunk-Index', chunkIndex.toString());
        xhr.setRequestHeader('X-Total-Chunks', totalChunks.toString());
        xhr.setRequestHeader('X-Filename', encodeURIComponent(file.name));
        xhr.setRequestHeader('X-Original-Type', file.type);
        xhr.setRequestHeader('X-File-Size', file.size.toString());
        
        xhr.send(chunk);
      });
    } catch (error) {
      console.error(`❌ Chunk ${chunkIndex + 1} failed:`, error);
      throw error;
    }
  }
  
  console.log('🎉 ALL CHUNKS UPLOADED! Finalizing...');
  
  // Finalize the upload
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    
    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const result = JSON.parse(xhr.responseText);
          console.log('🎉 CHUNKED UPLOAD FINALIZED!', result);
          resolve(result);
        } catch (e) {
          resolve({ success: true, response: xhr.responseText });
        }
      } else {
        reject(new Error(`Finalization failed: ${xhr.status}`));
      }
    });
    
    xhr.addEventListener('error', () => {
      reject(new Error('Finalization network error'));
    });
    
  xhr.open('POST', `${API_BASE}/submissions/finalize-chunks/${assignmentId}`, true);
    xhr.timeout = 30000;
    
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    xhr.setRequestHeader('Content-Type', 'application/json');
    
    xhr.send(JSON.stringify({
      uploadId,
      filename: file.name,
      originalType: file.type,
      fileSize: file.size,
      totalChunks
    }));
  });
};