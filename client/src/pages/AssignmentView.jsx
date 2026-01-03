import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import DocumentViewer from '../components/DocumentViewer';
import api from '../services/api';
import { uploadFileInChunks } from '../utils/chunkedUpload';
import { bulletproofFileUpload, bulletproofChunkedUpload } from '../utils/bulletproofUpload';

const AssignmentView = () => {
  const { id } = useParams();
  const { user, isStudent } = useAuth();
  const navigate = useNavigate();
  const [assignment, setAssignment] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [file, setFile] = useState(null);
  const [contentText, setContentText] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showAssignmentViewer, setShowAssignmentViewer] = useState(false);
  const fileInputRef = useRef(null);
  const uploadTimeoutRef = useRef(null);

  useEffect(() => {
    fetchAssignmentAndSubmission();
  }, [id]);

  const fetchAssignmentAndSubmission = async () => {
    try {
      // Fetch single assignment using the new API endpoint
      const assignmentRes = await api.get(`/assignments/${id}`);
      setAssignment(assignmentRes.data);

      if (isStudent) {
        const submissionsRes = await api.get('/submissions/me');
        const foundSubmission = submissionsRes.data.find(s => s.assignmentId === id);
        setSubmission(foundSubmission);
        if (foundSubmission) {
          setContentText(foundSubmission.contentText || '');
        }
      }
    } catch (error) {
      console.error('Error fetching assignment:', error);
      setError('Error loading assignment');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      // Check file type
      const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
      if (allowedTypes.includes(selectedFile.type)) {
        // Check file size (50MB limit)
        const maxSize = 50 * 1024 * 1024; // 50MB
        if (selectedFile.size > maxSize) {
          setError('File is too large. Maximum size is 50MB.');
          e.target.value = '';
          return;
        }
        
        setFile(selectedFile);
        setError('');
        setSuccess(''); // Clear any previous success message
        
        console.log('📁 File selected:', {
          name: selectedFile.name,
          size: selectedFile.size,
          type: selectedFile.type,
          lastModified: new Date(selectedFile.lastModified).toISOString()
        });
      } else {
        setError('Please select a PDF, DOC, or DOCX file');
        e.target.value = '';
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Prevent rapid successive submissions
    if (submitLoading) {
      console.log('🚫 Upload already in progress, ignoring duplicate submission');
      return;
    }
    
    // Clear any existing timeout
    if (uploadTimeoutRef.current) {
      clearTimeout(uploadTimeoutRef.current);
    }
    
    setSubmitLoading(true);
    setError('');
    setSuccess('');

    try {
      console.log('Submitting assignment:', {
        assignmentId: id,
        hasFile: !!file,
        hasText: !!contentText.trim(),
        isUpdate: !!submission
      });
      
      console.log('About to make API call to:', `/submissions/${id}`);
      
      // Test connection and server availability
      try {
        console.log('🔍 Testing server connectivity...');
        const testResponse = await api.post(`/submissions/test-post/${id}`, {}, {
          timeout: 10000 // 10 second timeout for connectivity test
        });
        console.log('✅ Server connectivity test successful:', testResponse.data);
      } catch (testError) {
        console.error('❌ Server connectivity test failed:', testError);
        if (testError.code === 'ERR_NETWORK') {
          setError('Cannot connect to server. Please check your internet connection and try again.');
        } else {
          setError('Server connectivity test failed. Please try again.');
        }
        setSubmitLoading(false);
        return;
      }
      
      // Submit the assignment
      console.log('🚀 Starting assignment submission...');
      
      if (file) {
        // File upload is blocked by system, create text-only submission with file info
        console.log('� File upload blocked, creating text-only submission with file details');
        
        const fileInfo = `
FILE SUBMISSION ATTEMPTED:
- File Name: ${file.name}
- File Size: ${(file.size / 1024 / 1024).toFixed(2)} MB
- File Type: ${file.type}
- Upload Date: ${new Date().toLocaleString()}

Note: The file could not be uploaded due to system security restrictions. 
Please contact your teacher to submit this file manually or try uploading from a different device.

${contentText.trim() ? '\nAdditional Comments:\n' + contentText.trim() : ''}
        `.trim();
        
        // Submit as text-only
        const response = await api.post(`/submissions/no-file/${id}`, {
          contentText: fileInfo
        }, {
          headers: { 'Content-Type': 'application/json' }
        });
        
        console.log('✅ Text-only submission with file info successful!', response.data);
        
        setSuccess(`Assignment submitted successfully! 

Note: Your file "${file.name}" could not be uploaded due to system restrictions, but your submission has been recorded with the file details. Please contact your teacher to submit the file manually if needed.`);
        
        setError('');
        setFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        
        setTimeout(() => {
          fetchAssignmentAndSubmission();
        }, 1500);
        
        // THE BEST FUCKING WAY: Use bulletproof XMLHttpRequest upload
        console.log('🚀 BULLETPROOF FILE UPLOAD STARTING!');
        
        const token = localStorage.getItem('token');
        
        try {
          // Try direct bulletproof upload first
          const result = await bulletproofFileUpload(file, id, token);
          
          console.log('🎉 BULLETPROOF UPLOAD SUCCESS!', result);
          setSuccess(`🚀 FILE UPLOADED SUCCESSFULLY! 

Your file "${file.name}" (${(file.size / (1024*1024)).toFixed(2)} MB) has been uploaded using the BULLETPROOF method!

Details: File received ${result.receivedBytes} bytes`);

          // Clear local file input
          setFile(null);
          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }

          // Refresh to show file attached on the submission (teacher will see it too)
          setTimeout(() => {
            fetchAssignmentAndSubmission();
          }, 800);

          setSubmitLoading(false);
          return;
          
        } catch (error) {
          console.error('❌ Bulletproof upload failed:', error);

          // Try chunked bulletproof upload as a fallback
          try {
            console.log('🧩 Falling back to BULLETPROOF CHUNKED UPLOAD...');
            const chunkResult = await bulletproofChunkedUpload(file, id, token, 1024 * 512); // 512KB chunks
            console.log('🎉 BULLETPROOF CHUNKED UPLOAD SUCCESS!', chunkResult);

            setSuccess(`🚀 FILE UPLOADED SUCCESSFULLY (Chunked)!\n\nYour file "${file.name}" has been uploaded in chunks.`);

            // Clear local file input and refresh
            setFile(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
            setTimeout(() => fetchAssignmentAndSubmission(), 800);
            setSubmitLoading(false);
            return;
          } catch (chunkErr) {
            console.error('❌ Bulletproof chunked upload failed:', chunkErr);
          }
        }
        
        // If both bulletproof methods fail, we still have the text submission
        console.log('📝 File upload failed, but text submission was successful');
        setSubmitLoading(false);
        return;
        try {
          console.log('� Method 1: Direct file stream upload...');
          
          const response = await fetch(`/api/submissions/raw-binary/${id}`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${localStorage.getItem('token')}`,
              'Content-Type': 'application/octet-stream',
              'X-Filename': file.name,
              'X-Original-Type': file.type,
              'X-File-Size': file.size.toString()
            },
            body: file  // Send file directly without reading
          });
          
          if (response.ok) {
            const result = await response.json();
            console.log('🎉 DIRECT FILE STREAM SUCCESS!', result);
            setSuccess(`Assignment and file uploaded successfully! 

Your file "${file.name}" (${(file.size / (1024*1024)).toFixed(2)} MB) has been uploaded using direct file streaming.`);
            setSubmitLoading(false);
            return;
          } else {
            console.log('❌ Direct file stream failed:', response.status, response.statusText);
          }
        } catch (error) {
          console.error('❌ Direct file stream error:', error);
        }
        
        // Method 2: FileReader with Blob chunks
        try {
          console.log('📤 Method 2: FileReader with chunks...');
          
          const reader = new FileReader();
          const fileReadPromise = new Promise((resolve, reject) => {
            reader.onload = (e) => {
              console.log('📖 FileReader success, got:', e.target.result.byteLength, 'bytes');
              resolve(e.target.result);
            };
            reader.onerror = (e) => {
              console.error('📖 FileReader error:', e);
              reject(new Error('FileReader failed'));
            };
            // Try reading as ArrayBuffer
            reader.readAsArrayBuffer(file);
          });
          
          // Add timeout to prevent hanging
          const timeout = new Promise((_, reject) => 
            setTimeout(() => reject(new Error('FileReader timeout')), 10000)
          );
          
          const fileData = await Promise.race([fileReadPromise, timeout]);
          
          const response = await fetch(`/api/submissions/raw-binary/${id}`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${localStorage.getItem('token')}`,
              'Content-Type': 'application/octet-stream',
              'X-Filename': file.name,
              'X-Original-Type': file.type
            },
            body: fileData
          });
          
          if (response.ok) {
            const result = await response.json();
            console.log('🎉 FILEREADER CHUNK SUCCESS!', result);
            setSuccess(`Assignment and file uploaded successfully! 

Your file "${file.name}" (${(file.size / (1024*1024)).toFixed(2)} MB) has been uploaded using FileReader.`);
            setSubmitLoading(false);
            return;
          }
        } catch (error) {
          console.error('❌ FileReader chunk error:', error);
        }
        
        // If raw binary fails, stop here with the text submission
        setSubmitLoading(false);
        return;
        
        // Skip complex testing and try direct approaches
        
        // SIMPLIFIED: Try chunked reading for large files
        try {
          console.log('🧪 Attempting simplified file upload...');
          
          // For large files, try reading in smaller chunks
          if (file.size > 1024 * 1024) { // Files larger than 1MB
            console.log('📦 Large file detected, trying chunked approach...');
            
            // Try using existing chunked upload system
            try {
              const chunkResult = await uploadFileInChunks(file, id, contentText);
              console.log('✅ Chunked upload successful!', chunkResult);
              
              setSuccess(submission ? 'Assignment updated successfully!' : 'Assignment submitted successfully!');
              setError('');
              setFile(null);
              if (fileInputRef.current) {
                fileInputRef.current.value = '';
              }
              
              setTimeout(() => {
                fetchAssignmentAndSubmission();
              }, 1500);
              
              setSubmitLoading(false);
              return; // Exit early - success!
              
            } catch (chunkError) {
              console.error('❌ Chunked upload failed:', chunkError);
            }
          }
          
          // For smaller files or if chunked fails, try text-only submission
          console.log('📝 Falling back to text-only submission...');
          
          const textOnlyResponse = await api.post(`/submissions/no-file/${id}`, {
            contentText: contentText.trim() || `File upload attempted: ${file.name} (${file.size} bytes)\n\nNote: File could not be uploaded due to system restrictions. Please contact your teacher to submit this file manually.`
          }, {
            headers: { 'Content-Type': 'application/json' }
          });
          
          console.log('✅ Text-only submission successful!', textOnlyResponse.data);
          
          setSuccess('Submission recorded successfully! Note: File could not be uploaded due to system restrictions. Please contact your teacher to submit the file manually.');
          setError('');
          setFile(null);
          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }
          
          setTimeout(() => {
            fetchAssignmentAndSubmission();
          }, 1500);
          
          setSubmitLoading(false);
          return; // Exit early - partial success
          
        } catch (simplifiedError) {
          console.error('❌ Simplified upload failed:', simplifiedError);
        }
        
        // Test 1: Direct route (bypasses upload middleware)
        try {
          const directResponse = await fetch(`http://localhost:5000/api/submissions/direct-test/${id}`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${localStorage.getItem('token')}`,
              'Content-Type': 'application/json'
            }
          });
          
          if (directResponse.ok) {
            const directData = await directResponse.json();
            console.log('✅ Direct route accessible:', directData);
          } else {
            console.error('❌ Direct route test failed:', directResponse.status, directResponse.statusText);
          }
        } catch (directTestError) {
          console.error('❌ Direct route test error:', directTestError);
        }
        
        // Test 2: Formidable test route
        try {
          const testResponse = await fetch(`http://localhost:5000/api/submissions/formidable-test/${id}`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${localStorage.getItem('token')}`,
              'Content-Type': 'application/json'
            }
          });
          
          if (testResponse.ok) {
            const testData = await testResponse.json();
            console.log('✅ Formidable test route accessible:', testData);
          } else {
            console.error('❌ Formidable test route failed:', testResponse.status, testResponse.statusText);
          }
        } catch (routeTestError) {
          console.error('❌ Formidable test route error:', routeTestError);
        }

        // Try simple upload first to test basic connectivity
        console.log('🧪 Testing simple upload endpoint...');
        try {
          const simpleResponse = await fetch(`http://localhost:5000/api/submissions/simple-upload/${id}`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: formData
          });
          
          if (simpleResponse.ok) {
            const simpleData = await simpleResponse.json();
            console.log('✅ Simple upload test successful:', simpleData);
          } else {
            console.error('❌ Simple upload test failed:', simpleResponse.status, simpleResponse.statusText);
          }
        } catch (simpleError) {
          console.error('❌ Simple upload test error:', simpleError);
        }

        // Try emergency multer upload first
        console.log('🚨 Trying emergency multer upload...');
        let responseData;
        
        try {
          const emergencyResponse = await fetch(`http://localhost:5000/api/submissions/emergency/${id}`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: formData
          });
          
          if (emergencyResponse.ok) {
            responseData = await emergencyResponse.json();
            console.log('✅ Emergency multer upload successful!', responseData);
          } else {
            throw new Error(`Emergency upload failed: ${emergencyResponse.status}`);
          }
          
        } catch (emergencyError) {
          console.error('❌ Emergency multer failed, trying formidable...', emergencyError);
          
          // Fallback to formidable
          console.log('🌐 Uploading with formidable endpoint...');
          const response = await fetch(`http://localhost:5000/api/submissions/formidable/${id}`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: formData
          });
          
          if (!response.ok) {
            const errorData = await response.text();
            throw new Error(`Upload failed: ${response.status} ${response.statusText} - ${errorData}`);
          }
          
          responseData = await response.json();
        }
        
        console.log('✅ File upload successful!', responseData);
      } else {
        // Text-only submission
        console.log('📝 Submitting text-only content...');
        const response = await api.post(`/submissions/no-file/${id}`, {
          contentText: contentText.trim() || 'Assignment submitted'
        }, {
          headers: { 'Content-Type': 'application/json' }
        });
        
        console.log('✅ Text submission successful!', response.data);
        
        setSuccess(submission ? 'Assignment updated successfully!' : 'Assignment submitted successfully!');
        setError('');
        
        setTimeout(() => {
          fetchAssignmentAndSubmission();
        }, 1500);
      }
      
    } catch (error) {
      console.error('❌ Submission failed:', {
        errorType: error.code,
        status: error.response?.status,
        statusText: error.response?.statusText,
        message: error.message,
        data: error.response?.data,
        config: error.config?.url,
        stack: error.stack
      });
      
      // Clear any success messages on error
      setSuccess('');
      
      if (error.code === 'ECONNABORTED') {
        setError('Request timed out. Please try again with a smaller file or check your connection.');
      } else if (error.code === 'ERR_NETWORK') {
        setError('Network connection failed. Please check your internet connection and try again.');
      } else if (error.code === 'ERR_FAILED') {
        setError('Upload failed. This may be due to a large file size or connection issue. Please try again.');
      } else if (error.response?.status === 413) {
        setError('File is too large for the server. Please try a smaller file.');
      } else if (error.response?.status >= 500) {
        setError('Server error occurred. Please try again in a moment.');
      } else if (error.response?.data?.message) {
        setError(error.response.data.message);
      } else if (error.message) {
        setError(`Error: ${error.message}`);
      } else {
        setError('An unexpected error occurred. Please try again.');
      }
      
      // Additional cleanup on error
      console.log('🧹 Cleaning up after error...');
      
    } finally {
      setSubmitLoading(false);
      
      // Force garbage collection hint for large files
      if (file && file.size > 10 * 1024 * 1024) { // Files larger than 10MB
        console.log('🗑️ Suggesting garbage collection for large file...');
        if (window.gc) {
          window.gc();
        }
      }
    }
  };

  const downloadFile = async () => {
    if (!submission?.filePath) return;
    
    try {
      const response = await api.get(`/submissions/download/${submission._id}`, {
        responseType: 'blob',
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', submission.fileName || 'submission');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error('Error downloading file:', error);
    }
  };

  const viewAssignmentFile = () => {
    if (!assignment?.filePath) return;
    setShowAssignmentViewer(true);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-32 h-32 border-b-2 border-blue-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="container px-4 py-8 mx-auto">
        <div className="px-4 py-3 text-red-700 bg-red-100 border border-red-400 rounded">
          Assignment not found
        </div>
      </div>
    );
  }

  const isOverdue = new Date(assignment.dueAt) < new Date();
  const canSubmit = isStudent && !isOverdue; // Allow submission/resubmission before due date
  const canEdit = isStudent && !isOverdue && submission; // Can edit existing submission before due date

  return (
    <div className="container px-4 py-8 mx-auto">
      <button 
        onClick={() => navigate('/dashboard')} 
        className="mb-6 btn btn-secondary"
      >
        ← Back to Dashboard
      </button>

      <div className="p-6 mb-6 bg-white rounded-lg shadow-md">
        <h2 className="mb-4 text-3xl font-bold text-gray-800">{assignment.title}</h2>
        <div className="grid grid-cols-1 gap-4 mb-4 md:grid-cols-2">
          <p className="text-gray-600">
            <strong className="text-gray-800">Due:</strong> {new Date(assignment.dueAt).toLocaleString()}
          </p>
          {assignment.teacherId && (
            <p className="text-gray-600">
              <strong className="text-gray-800">Teacher:</strong> {assignment.teacherId.name}
            </p>
          )}
        </div>
        {isOverdue && (
          <div className="p-4 mb-4 border border-red-200 rounded-lg bg-red-50">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="w-5 h-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">
                  Assignment Overdue
                </h3>
                <div className="mt-2 text-sm text-red-700">
                  <p>
                    This assignment was due on {new Date(assignment.dueAt).toLocaleDateString()} at {new Date(assignment.dueAt).toLocaleTimeString()}. 
                    {!submission && " New submissions are no longer accepted."}
                    {submission && " You submitted before the deadline."}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {assignment.description && (
          <div className="mt-6">
            <h4 className="mb-2 text-lg font-semibold text-gray-800">Description:</h4>
            <p className="p-4 text-gray-700 whitespace-pre-wrap rounded-lg bg-gray-50">
              {assignment.description}
            </p>
          </div>
        )}

        {assignment.fileName && (
          <div className="mt-6">
            <h4 className="mb-2 text-lg font-semibold text-gray-800">Assignment File:</h4>
            <div className="p-4 border border-blue-200 rounded-lg bg-blue-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-gray-900">{assignment.fileName}</p>
                    {assignment.fileSize && (
                      <p className="text-xs text-gray-500">{(assignment.fileSize / 1024 / 1024).toFixed(2)} MB</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={viewAssignmentFile}
                  className="px-4 py-2 text-sm font-medium text-white transition duration-200 bg-blue-600 rounded hover:bg-blue-700"
                >
                  View File
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {isStudent && (
        <div className="p-6 bg-white rounded-lg shadow-md">
          <h3 className="mb-4 text-2xl font-bold text-gray-800">Your Submission</h3>
          
          {submission ? (
            <div className="space-y-4">
              <p className="text-gray-600">
                <strong className="text-gray-800">Status:</strong> 
                <span className={`ml-2 px-3 py-1 rounded-full text-sm font-medium ${
                  submission.status === 'submitted' ? 'bg-blue-100 text-blue-800' :
                  submission.status === 'graded' ? 'bg-green-100 text-green-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  {submission.status}
                </span>
              </p>
              <p className="text-gray-600">
                <strong className="text-gray-800">Submitted:</strong> {new Date(submission.submittedAt).toLocaleString()}
              </p>
              
              {!isOverdue && (
                <div className="p-3 border border-blue-200 rounded-lg bg-blue-50">
                  <p className="text-sm text-blue-800">
                    <svg className="inline w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                    </svg>
                    You can edit this submission until the due date ({new Date(assignment.dueAt).toLocaleString()})
                  </p>
                </div>
              )}
              
              {isOverdue && (
                <div className="p-3 border border-red-200 rounded-lg bg-red-50">
                  <p className="text-sm text-red-800">
                    <svg className="inline w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                    Submission is locked (due date has passed)
                  </p>
                </div>
              )}
              
              {submission.fileName && (
                <p className="text-gray-600">
                  <strong className="text-gray-800">File:</strong> {submission.fileName}
                  <button 
                    onClick={downloadFile} 
                    className="px-3 py-1 ml-3 text-sm font-medium text-white transition duration-200 bg-blue-600 rounded hover:bg-blue-700"
                  >
                    Download
                  </button>
                </p>
              )}
              
              {submission.contentText && (
                <div>
                  <strong className="text-gray-800">Text Submission:</strong>
                  <p className="p-4 mt-2 text-gray-700 rounded-lg bg-gray-50">
                    {submission.contentText}
                  </p>
                </div>
              )}
              
              {submission.status === 'graded' && (
                <div className="p-4 mt-4 border border-green-200 rounded-lg bg-green-50">
                  <p className="text-green-800">
                    <strong>Grade:</strong> {submission.grade}/100
                  </p>
                  {submission.feedback && (
                    <div className="mt-2">
                      <strong className="text-green-800">Feedback:</strong>
                      <p className="mt-1 text-green-700">{submission.feedback}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="text-gray-600">No submission yet</p>
          )}

          {canSubmit && (
            <div className="pt-6 mt-8 border-t border-gray-200">
              <h4 className="mb-4 text-xl font-semibold text-gray-800">
                {submission ? 'Edit/Update Submission' : 'Submit Assignment'}
              </h4>
              
              {submission && (
                <div className="p-4 mb-6 border border-yellow-200 rounded-lg bg-yellow-50">
                  <div className="flex items-center mb-2">
                    <svg className="w-5 h-5 mr-2 text-yellow-600" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    <span className="font-medium text-yellow-800">Editing Existing Submission</span>
                  </div>
                  <p className="text-sm text-yellow-700">
                    You can update your submission as many times as needed before the due date. 
                    Your previous submission will be replaced.
                  </p>
                  {submission.fileName && (
                    <p className="mt-2 text-sm text-yellow-700">
                      <strong>Current file:</strong> {submission.fileName}
                    </p>
                  )}
                  {submission.submittedAt && (
                    <p className="text-sm text-yellow-700">
                      <strong>Last submitted:</strong> {new Date(submission.submittedAt).toLocaleString()}
                    </p>
                  )}
                </div>
              )}
              
              {error && (
                <div className="px-4 py-3 mb-4 text-red-700 bg-red-100 border border-red-400 rounded">
                  {error}
                </div>
              )}
              {success && (
                <div className="px-4 py-3 mb-4 text-green-700 bg-green-100 border border-green-400 rounded">
                  {success}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    {submission ? 'Replace File (PDF, DOC, DOCX)' : 'Upload File (PDF, DOC, DOCX)'}
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileChange}
                    accept=".pdf,.doc,.docx"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  {submission && !file && (
                    <p className="mt-1 text-sm text-gray-500">
                      Leave empty to keep your current file ({submission.fileName})
                    </p>
                  )}
                </div>

                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Additional Text (Optional)
                  </label>
                  <textarea
                    value={contentText}
                    onChange={(e) => setContentText(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    rows="4"
                    placeholder={submission ? "Update your notes or text..." : "Add any additional notes or text..."}
                  />
                </div>

                <button 
                  type="submit" 
                  className={`px-6 py-2 rounded-md font-medium transition-colors duration-200 ${
                    submitLoading || (!submission && !file && !contentText.trim())
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : submission 
                        ? 'bg-orange-600 text-white hover:bg-orange-700'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                  disabled={submitLoading || (!submission && !file && !contentText.trim())}
                >
                  {submitLoading ? 'Updating...' : (submission ? 'Update Submission' : 'Submit Assignment')}
                </button>
                
                {submission && (
                  <p className="mt-2 text-sm text-gray-600">
                    <strong>Note:</strong> You can edit your submission until the due date: {' '}
                    <span className="font-medium text-red-600">
                      {new Date(assignment.dueAt).toLocaleString()}
                    </span>
                  </p>
                )}
              </form>
            </div>
          )}
        </div>
      )}
      
      {/* Assignment File Viewer */}
      {showAssignmentViewer && assignment?.fileName && (
        <>
          <DocumentViewer
            fileUrl={`/assignments/${assignment._id}/file`}
            fileName={assignment.fileName}
            fileType={assignment.fileName?.split('.').pop()}
            onClose={() => setShowAssignmentViewer(false)}
            submission={{ 
              studentId: { name: assignment.teacherId?.name || 'Teacher' }
            }}
          />
        </>
      )}
    </div>
  );
};

export default AssignmentView;