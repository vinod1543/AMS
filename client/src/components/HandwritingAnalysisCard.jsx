/**
 * Handwriting Analysis Card Component
 * 
 * Displays individual submission handwriting analysis results
 * Features:
 * - Submission details and student information
 * - Similarity scores and classification
 * - Matched submissions with similarity percentages
 * - Visual indicators and status badges
 * - Action buttons for analysis and review
 */

import React, { useState } from 'react';

const HandwritingAnalysisCard = ({ 
  submission, 
  threshold, 
  onAnalyze, 
  onDelete,
  onViewSubmission 
}) => {
  const [expanded, setExpanded] = useState(false);
  
  /**
   * Get classification based on similarity score
   */
  const getClassification = (score) => {
    if (score >= 0.9) return { label: 'Potential Match', color: 'red', bg: 'bg-red-50', text: 'text-red-700' };
    if (score >= 0.8) return { label: 'Highly Similar', color: 'orange', bg: 'bg-orange-50', text: 'text-orange-700' };
    if (score >= 0.6) return { label: 'Similar', color: 'yellow', bg: 'bg-yellow-50', text: 'text-yellow-700' };
    return { label: 'Unique', color: 'green', bg: 'bg-green-50', text: 'text-green-700' };
  };
  
  /**
   * Get status badge styling
   */
  const getStatusBadge = (status) => {
    const styles = {
      completed: { bg: 'bg-green-100', text: 'text-green-800', icon: '✅' },
      processing: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: '⏳' },
      failed: { bg: 'bg-red-100', text: 'text-red-800', icon: '❌' },
      pending: { bg: 'bg-gray-100', text: 'text-gray-800', icon: '📋' }
    };
    return styles[status] || styles.pending;
  };
  
  /**
   * Format date for display
   */
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  /**
   * Get progress bar styling based on similarity score
   */
  const getProgressBarColor = (score) => {
    if (score >= 0.9) return 'bg-red-500';
    if (score >= 0.8) return 'bg-orange-500';
    if (score >= 0.6) return 'bg-yellow-500';
    return 'bg-green-500';
  };
  
  const classification = getClassification(submission.maxSimilarityScore);
  const statusBadge = getStatusBadge(submission.analysisStatus);
  
  return (
    <div className="bg-white rounded-lg shadow-sm border hover:shadow-md transition-shadow">
      {/* Main Card Content */}
      <div className="p-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <div className="flex items-center space-x-3 mb-2">
              <h3 className="text-lg font-semibold text-gray-900">
                {submission.student.name}
              </h3>
              <span className="text-sm text-gray-500">
                {submission.student.email}
              </span>
              {submission.flaggedForReview && (
                <span className="px-2 py-1 bg-red-100 text-red-800 text-xs font-medium rounded-full">
                  🚩 Flagged
                </span>
              )}
            </div>
            
            <div className="flex items-center space-x-4 text-sm text-gray-600">
              <span>📝 Submitted: {formatDate(submission.submissionDate)}</span>
              <span>🔍 Analyzed: {formatDate(submission.analysisDate)}</span>
            </div>
          </div>
          
          {/* Status Badge */}
          <div className={`px-3 py-1 rounded-full text-sm font-medium ${statusBadge.bg} ${statusBadge.text}`}>
            {statusBadge.icon} {submission.analysisStatus}
          </div>
        </div>
        
        {/* Similarity Score Section */}
        {submission.analysisStatus === 'completed' && (
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">
                Maximum Similarity Score
              </span>
              <div className="flex items-center space-x-2">
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${classification.bg} ${classification.text}`}>
                  {classification.label}
                </span>
                <span className="text-lg font-bold text-gray-900">
                  {(submission.maxSimilarityScore * 100).toFixed(1)}%
                </span>
              </div>
            </div>
            
            {/* Progress Bar */}
            <div className="w-full bg-gray-200 rounded-full h-2 mb-3">
              <div
                className={`h-2 rounded-full transition-all duration-300 ${getProgressBarColor(submission.maxSimilarityScore)}`}
                style={{ width: `${submission.maxSimilarityScore * 100}%` }}
              ></div>
            </div>
            
            {/* Threshold Indicator */}
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>0%</span>
              <span>Threshold: {(threshold * 100).toFixed(0)}%</span>
              <span>100%</span>
            </div>
          </div>
        )}
        
        {/* Similar Submissions Preview */}
        {submission.similarSubmissions && submission.similarSubmissions.length > 0 && (
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">
                Similar Submissions ({submission.similarSubmissions.length})
              </span>
              {submission.similarSubmissions.length > 3 && (
                <button
                  onClick={() => setExpanded(!expanded)}
                  className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                >
                  {expanded ? 'Show Less' : `Show All (${submission.similarSubmissions.length})`}
                </button>
              )}
            </div>
            
            <div className="space-y-2">
              {(expanded ? submission.similarSubmissions : submission.similarSubmissions.slice(0, 3))
                .map((similar, index) => (
                <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded-md">
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 rounded-full bg-orange-400"></div>
                    <span className="text-sm text-gray-900">{similar.student.name}</span>
                    <span className="text-xs text-gray-500">({similar.student.email})</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-sm font-medium text-gray-700">
                      {(similar.similarityScore * 100).toFixed(1)}%
                    </span>
                    {onViewSubmission && (
                      <button
                        onClick={() => onViewSubmission(similar.submissionId)}
                        className="text-blue-600 hover:text-blue-800 text-xs"
                      >
                        View
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {/* Analysis Features Summary */}
        {submission.analysisStatus === 'completed' && submission.featuresExtracted && (
          <div className="mb-4 p-3 bg-gray-50 rounded-md">
            <h4 className="text-sm font-medium text-gray-700 mb-2">Analysis Features</h4>
            <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
              <div>🔍 HOG Features: {submission.featuresExtracted.hog ? '✅' : '❌'}</div>
              <div>🖼️ LBP Features: {submission.featuresExtracted.lbp ? '✅' : '❌'}</div>
              <div>🧠 CNN Embeddings: {submission.featuresExtracted.cnn ? '✅' : '❌'}</div>
              <div>📊 Statistical: {submission.featuresExtracted.statistical ? '✅' : '❌'}</div>
            </div>
          </div>
        )}
        
        {/* Error Message */}
        {submission.analysisStatus === 'failed' && submission.errorMessage && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
            <div className="flex items-center space-x-2">
              <span className="text-red-500">⚠️</span>
              <span className="text-sm font-medium text-red-800">Analysis Failed</span>
            </div>
            <p className="text-sm text-red-700 mt-1">{submission.errorMessage}</p>
          </div>
        )}
        
        {/* Processing Status */}
        {submission.analysisStatus === 'processing' && (
          <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
            <div className="flex items-center space-x-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-yellow-600"></div>
              <span className="text-sm font-medium text-yellow-800">Analysis in Progress</span>
            </div>
            <p className="text-sm text-yellow-700 mt-1">
              Extracting handwriting features and comparing with other submissions...
            </p>
          </div>
        )}
      </div>
      
      {/* Action Buttons */}
      <div className="px-6 py-3 bg-gray-50 border-t flex items-center justify-between">
        <div className="flex space-x-2">
          {submission.analysisStatus !== 'processing' && (
            <button
              onClick={onAnalyze}
              className="px-3 py-1 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors"
            >
              {submission.analysisStatus === 'completed' ? '🔄 Re-analyze' : '🔍 Analyze'}
            </button>
          )}
          
          {onViewSubmission && (
            <button
              onClick={() => onViewSubmission(submission.submissionId)}
              className="px-3 py-1 bg-gray-600 text-white text-sm rounded-md hover:bg-gray-700 transition-colors"
            >
              👁️ View Submission
            </button>
          )}
        </div>
        
        <div className="flex space-x-2">
          {submission.flaggedForReview && (
            <span className="px-2 py-1 bg-red-100 text-red-800 text-xs rounded-md">
              Requires Review
            </span>
          )}
          
          {submission.analysisStatus === 'completed' && (
            <button
              onClick={onDelete}
              className="px-3 py-1 bg-red-100 text-red-700 text-sm rounded-md hover:bg-red-200 transition-colors"
            >
              🗑️ Delete Analysis
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default HandwritingAnalysisCard;