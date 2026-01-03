// Chunked file upload that actually works
export async function uploadFileInChunks(file, assignmentId, contentText = '') {
  const CHUNK_SIZE = 64 * 1024; // 64KB chunks
  const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
  const uploadId = Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  
  console.log(`📤 Starting chunked upload: ${totalChunks} chunks, uploadId: ${uploadId}`);
  
  try {
    // Step 1: Initialize upload
    const initResponse = await fetch('/api/submissions/chunk-init', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      },
      body: JSON.stringify({
        assignmentId,
        fileName: file.name,
        fileSize: file.size,
        totalChunks,
        uploadId,
        contentText
      })
    });
    
    if (!initResponse.ok) throw new Error('Failed to initialize upload');
    
    // Step 2: Upload chunks
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      const start = chunkIndex * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, file.size);
      const chunk = file.slice(start, end);
      
      const formData = new FormData();
      formData.append('chunk', chunk);
      formData.append('chunkIndex', chunkIndex.toString());
      formData.append('uploadId', uploadId);
      formData.append('assignmentId', assignmentId);
      
      console.log(`📦 Uploading chunk ${chunkIndex + 1}/${totalChunks}`);
      
      const chunkResponse = await fetch('/api/submissions/chunk-upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });
      
      if (!chunkResponse.ok) {
        throw new Error(`Failed to upload chunk ${chunkIndex + 1}`);
      }
    }
    
    // Step 3: Finalize upload
    const finalizeResponse = await fetch('/api/submissions/chunk-finalize', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      },
      body: JSON.stringify({
        uploadId,
        assignmentId
      })
    });
    
    if (!finalizeResponse.ok) throw new Error('Failed to finalize upload');
    
    const result = await finalizeResponse.json();
    console.log('✅ Chunked upload successful!');
    return result;
    
  } catch (error) {
    console.error('❌ Chunked upload failed:', error);
    throw error;
  }
}