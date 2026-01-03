import React, { useState, useEffect } from 'react';
import api from '../services/api';

const DocumentViewer = ({ fileUrl, fileName, fileType, onClose, submission }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [blobUrl, setBlobUrl] = useState(null);

  const fileExtension = fileType || fileName.split('.').pop().toLowerCase();

  useEffect(() => {
    const fetchFile = async () => {
      try {
        setLoading(true);
        console.log('DocumentViewer fetching:', fileUrl);
        
        // For Word documents, we don't need to fetch as blob since we can't preview them
        if (fileExtension === 'doc' || fileExtension === 'docx') {
          setLoading(false);
          return;
        }
        
        const response = await api.get(fileUrl, {
          responseType: 'blob',
        });
        
        const blob = new Blob([response.data], { 
          type: response.headers['content-type'] || 'application/octet-stream' 
        });
        const url = URL.createObjectURL(blob);
        setBlobUrl(url);
        setLoading(false);
      } catch (err) {
        console.error('DocumentViewer error:', {
          status: err.response?.status,
          statusText: err.response?.statusText,
          data: err.response?.data,
          message: err.message,
          fileUrl: fileUrl
        });
        
        if (err.response?.status === 404) {
          setError('File not found. The assignment file may have been removed or moved.');
        } else if (err.response?.status === 403) {
          setError('Access denied. You do not have permission to view this file.');
        } else if (err.response?.status === 401) {
          setError('Please log in to view this file.');
        } else {
          setError('Failed to load file: ' + (err.response?.data?.message || err.message));
        }
        setLoading(false);
      }
    };

    if (fileUrl && fileName) {
      fetchFile();
    }

    // Cleanup blob URL when component unmounts
    return () => {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
      }
    };
  }, [fileUrl, fileName, fileExtension]);

  if (!fileUrl || !fileName) {
    return null;
  }

  const handleDownload = async () => {
    try {
      if (blobUrl) {
        // Use existing blob URL for non-Word documents
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        // For Word documents, fetch and download directly
        const response = await api.get(fileUrl, {
          responseType: 'blob',
        });
        
        const blob = new Blob([response.data], { 
          type: response.headers['content-type'] || 'application/octet-stream' 
        });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        // Clean up the temporary URL
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error('Download failed:', err);
      setError('Download failed: ' + (err.response?.data?.message || err.message));
    }
  };

  const renderViewer = () => {
    if (fileExtension === 'pdf') {
      if (!blobUrl) {
        return null; // Still loading PDF
      }
      return (
        <iframe
          src={blobUrl}
          className="w-full h-full border-0"
          title={`PDF Viewer - ${fileName}`}
        />
      );
    } else if (fileExtension === 'doc' || fileExtension === 'docx') {
      // For DOCX files, show a better interface since browsers don't support them natively
      return (
        <div className="flex items-center justify-center h-full bg-gray-50">
          <div className="text-center max-w-md px-6">
            <svg className="mx-auto h-20 w-20 text-blue-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">Word Document</h3>
            <p className="text-gray-600 mb-1 font-medium">
              {fileName}
            </p>
            <p className="text-sm text-gray-500 mb-6">
              Word documents cannot be previewed directly in the browser. Please download the file to view it with Microsoft Word, Google Docs, or any compatible application.
            </p>
            
            <div className="space-y-3">
              <button
                onClick={handleDownload}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-medium transition duration-200 flex items-center justify-center"
              >
                <svg className="h-5 w-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Download & Open
              </button>
            </div>
            
            <p className="text-xs text-gray-400 mt-4">
              💡 Tip: You can also open this file directly in Google Docs by uploading it to Google Drive.
            </p>
          </div>
        </div>
      );
    } else {
      return (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <h3 className="mt-4 text-lg font-medium text-gray-900">Preview not available</h3>
            <p className="mt-2 text-gray-500">This file type cannot be previewed in the browser.</p>
            <button
              onClick={handleDownload}
              className="mt-4 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md transition duration-200"
            >
              Download File
            </button>
          </div>
        </div>
      );
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full h-full max-w-6xl max-h-screen m-4 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="flex-shrink-0">
              <svg className="h-6 w-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-900 truncate">
                {fileName}
              </h3>
              <p className="text-sm text-gray-500">
                {submission?.studentId?.name ? `Submitted by: ${submission.studentId.name}` : 'Assignment File'}
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <button
              onClick={handleDownload}
              className="bg-gray-600 hover:bg-gray-700 text-white px-3 py-1.5 rounded text-sm font-medium transition duration-200 flex items-center"
            >
              <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Download
            </button>
            
            <button
              onClick={onClose}
              className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded text-sm font-medium transition duration-200 flex items-center"
            >
              <svg className="h-4 w-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
              Close
            </button>
          </div>
        </div>
        
        {/* Content */}
        <div className="flex-1 relative">
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                <p className="mt-4 text-gray-600">Loading document...</p>
              </div>
            </div>
          )}
          
          {error && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-50">
              <div className="text-center">
                <svg className="mx-auto h-16 w-16 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h3 className="mt-4 text-lg font-medium text-gray-900">Error Loading Document</h3>
                <p className="mt-2 text-gray-500">{error}</p>
                <button
                  onClick={handleDownload}
                  className="mt-4 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md transition duration-200"
                >
                  Download Instead
                </button>
              </div>
            </div>
          )}
          
          {!error && !loading && renderViewer()}
        </div>
        
        {/* Footer Info */}
        {submission?.contentText && (
          <div className="p-4 border-t border-gray-200 bg-gray-50">
            <h4 className="font-medium text-gray-900 mb-2">Additional Notes:</h4>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{submission.contentText}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DocumentViewer;