/**
 * AI File Analyzer Component
 * 
 * Allows users to upload files and get real-time AI detection analysis.
 * Can be used standalone or integrated into submission workflows.
 */

import React, { useState, useRef } from 'react';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import AIDetectionBadge from './AIDetectionBadge';
import api from '../services/api';

const AIFileAnalyzer = ({ 
  onAnalysisComplete,
  assignmentId,
  submissionId,
  allowedFileTypes = ['pdf', 'jpg', 'jpeg', 'png', 'bmp', 'tiff', 'webp', 'txt', 'md'],
  maxFileSize = 50 * 1024 * 1024, // 50MB
  className = ''
}) => {
  const [file, setFile] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  // Supported file extensions for display
  const getFileTypeLabel = (types) => {
    const labels = {
      pdf: 'PDF',
      jpg: 'JPG', jpeg: 'JPEG', png: 'PNG', bmp: 'BMP', tiff: 'TIFF', webp: 'WebP',
      txt: 'Text', md: 'Markdown'
    };
    return types.map(type => labels[type] || type.toUpperCase()).join(', ');
  };

  // File validation
  const validateFile = (file) => {
    if (!file) return 'No file selected';
    
    // Check file size
    if (file.size > maxFileSize) {
      return `File size exceeds limit (${Math.round(maxFileSize / 1024 / 1024)}MB)`;
    }
    
    // Check file type
    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    if (!allowedFileTypes.includes(fileExtension)) {
      return `Unsupported file type. Allowed: ${getFileTypeLabel(allowedFileTypes)}`;
    }
    
    return null;
  };

  // Handle file selection
  const handleFileSelect = (selectedFile) => {
    const validationError = validateFile(selectedFile);
    if (validationError) {
      setError(validationError);
      return;
    }
    
    setFile(selectedFile);
    setError(null);
    setResult(null);
  };

  // Handle file input change
  const handleFileInputChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      handleFileSelect(selectedFile);
    }
  };

  // Handle drag and drop
  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      handleFileSelect(droppedFile);
    }
  };

  // Analyze file for AI content
  const analyzeFile = async () => {
    if (!file) return;
    
    setAnalyzing(true);
    setError(null);
    
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      if (assignmentId) {
        formData.append('assignmentId', assignmentId);
      }
      
      if (submissionId) {
        formData.append('submissionId', submissionId);
      }
      
      const response = await api.post('/ai-detection/check', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      const analysisResult = response.data.data;
      setResult(analysisResult);
      
      // Call callback if provided
      if (onAnalysisComplete) {
        onAnalysisComplete(analysisResult);
      }
      
    } catch (err) {
      console.error('AI analysis failed:', err);
      setError(err.response?.data?.error || 'Analysis failed. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  // Reset component
  const reset = () => {
    setFile(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Format file size for display
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <Card className={`p-6 ${className}`}>
      <div className="space-y-4">
        {/* Header */}
        <div>
          <h3 className="text-lg font-semibold text-gray-900">AI Content Analysis</h3>
          <p className="text-sm text-gray-600 mt-1">
            Upload a file to check for AI-generated content
          </p>
        </div>

        {/* File Upload Area */}
        {!file && (
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragOver 
                ? 'border-blue-400 bg-blue-50' 
                : 'border-gray-300 hover:border-gray-400'
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="space-y-4">
              <div className="text-4xl text-gray-400">📄</div>
              <div>
                <p className="text-sm text-gray-600">
                  Drop your file here, or{' '}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-blue-600 hover:text-blue-700 font-medium"
                  >
                    browse
                  </button>
                </p>
                <p className="text-xs text-gray-500 mt-2">
                  Supported formats: {getFileTypeLabel(allowedFileTypes)}
                </p>
                <p className="text-xs text-gray-500">
                  Maximum file size: {Math.round(maxFileSize / 1024 / 1024)}MB
                </p>
              </div>
            </div>
            
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileInputChange}
              accept={allowedFileTypes.map(type => `.${type}`).join(',')}
              className="hidden"
            />
          </div>
        )}

        {/* Selected File Info */}
        {file && !result && (
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="text-2xl">📄</div>
                <div>
                  <div className="text-sm font-medium text-gray-900">{file.name}</div>
                  <div className="text-xs text-gray-500">
                    {formatFileSize(file.size)} • {file.type || 'Unknown type'}
                  </div>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <Button
                  onClick={analyzeFile}
                  disabled={analyzing}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {analyzing ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Analyzing...
                    </>
                  ) : (
                    '🔍 Analyze'
                  )}
                </Button>
                
                <Button
                  onClick={reset}
                  variant="outline"
                  disabled={analyzing}
                >
                  Remove
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Analysis Results */}
        {result && (
          <div className="bg-white border rounded-lg p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-lg font-semibold text-gray-900">Analysis Results</h4>
              <Button onClick={reset} variant="outline" size="sm">
                Analyze Another File
              </Button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* AI Detection Badge */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">AI Detection</label>
                <div>
                  <AIDetectionBadge
                    aiPercentage={result.aiPercentage}
                    aiConfidence={result.confidence}
                    category={result.category}
                    riskLevel={result.riskLevel}
                    size="lg"
                  />
                </div>
              </div>
              
              {/* Risk Assessment */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Risk Assessment</label>
                <div className={`inline-flex items-center px-3 py-2 rounded-full text-sm font-medium ${
                  result.riskLevel === 'high' ? 'bg-red-100 text-red-800' :
                  result.riskLevel === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-green-100 text-green-800'
                }`}>
                  {result.riskLevel === 'high' && '🚨'}
                  {result.riskLevel === 'medium' && '⚠️'}
                  {result.riskLevel === 'low' && '✅'}
                  {' '}{result.riskLevel?.toUpperCase()} RISK
                </div>
              </div>
            </div>
            
            {/* Detailed Information */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t">
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Confidence Score
                </label>
                <div className="text-sm text-gray-900 mt-1">
                  {(result.confidence * 100).toFixed(1)}%
                </div>
              </div>
              
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Text Length
                </label>
                <div className="text-sm text-gray-900 mt-1">
                  {result.analysis.wordCount} words
                </div>
              </div>
              
              <div>
                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Extraction Method
                </label>
                <div className="text-sm text-gray-900 mt-1 capitalize">
                  {result.analysis.extractionMethod}
                </div>
              </div>
            </div>
            
            {/* Flag Indicator */}
            {result.flagged && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex items-center">
                  <div className="text-red-600 mr-3">⚠️</div>
                  <div>
                    <div className="text-sm font-medium text-red-800">
                      AI-Assisted Submission Detected
                    </div>
                    <div className="text-sm text-red-700 mt-1">
                      This submission has been flagged for having a high likelihood ({result.aiPercentage}%) of AI-generated content.
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Error Display */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center">
              <div className="text-red-600 mr-3">❌</div>
              <div className="text-sm text-red-800">{error}</div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
};

export default AIFileAnalyzer;