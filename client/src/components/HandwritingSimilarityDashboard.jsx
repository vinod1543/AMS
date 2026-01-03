/**
 * Handwriting Similarity Dashboard Component
 * 
 * Main dashboard for teachers to view and manage handwriting analysis results
 * Features:
 * - Assignment overview with similarity statistics
 * - Flagged submissions list with similarity scores
 * - Batch analysis controls
 * - Individual submission analysis
 */

import React, { useState, useEffect } from 'react';
import api from '../services/api';
import HandwritingAnalysisCard from './HandwritingAnalysisCard';
import SimilarityThresholdControl from './SimilarityThresholdControl';
import toast from 'react-hot-toast';

const HandwritingSimilarityDashboard = ({ assignmentId }) => {
  // State management
  const [similarityData, setSimilarityData] = useState(null);
  const [analysisStatus, setAnalysisStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [threshold, setThreshold] = useState(0.8);
  const [filterStatus, setFilterStatus] = useState('all'); // all, flagged, unique
  const [sortBy, setSortBy] = useState('similarity'); // similarity, student, date
  
  /**
   * Load handwriting similarity data for the assignment
   */
  const loadSimilarityData = async () => {
    try {
      setLoading(true);
      
      // Load similarity check results
      const similarityResponse = await api.get(`/handwriting/check-similarity/${assignmentId}`, {
        params: { threshold }
      });
      
      // Load assignment analysis summary
      const summaryResponse = await api.get(`/handwriting/assignment-summary/${assignmentId}`);
      
      setSimilarityData(similarityResponse.data);
      setAnalysisStatus(summaryResponse.data);
      
    } catch (error) {
      console.error('Failed to load similarity data:', error);
      toast.error('Failed to load handwriting analysis data');
    } finally {
      setLoading(false);
    }
  };
  
  /**
   * Start batch analysis for all submissions in the assignment
   */
  const startBatchAnalysis = async () => {
    try {
      setProcessing(true);
      
      const response = await api.post(`/handwriting/batch-analyze/${assignmentId}`);
      
      toast.success('Batch handwriting analysis started. This may take several minutes.');
      
      // Poll for updates every 10 seconds
      const pollInterval = setInterval(async () => {
        try {
          const statusResponse = await api.get(`/handwriting/assignment-summary/${assignmentId}`);
          setAnalysisStatus(statusResponse.data);
          
          // Stop polling when all analyses are complete
          const totalSubmissions = statusResponse.data.summary.statusBreakdown.completed +
                                 statusResponse.data.summary.statusBreakdown.processing +
                                 statusResponse.data.summary.statusBreakdown.failed +
                                 statusResponse.data.summary.statusBreakdown.pending;
          
          const completedAndFailed = statusResponse.data.summary.statusBreakdown.completed +
                                   statusResponse.data.summary.statusBreakdown.failed;
          
          if (completedAndFailed >= totalSubmissions && totalSubmissions > 0) {
            clearInterval(pollInterval);
            setProcessing(false);
            await loadSimilarityData(); // Refresh similarity data
            toast.success('Batch analysis completed!');
          }
        } catch (error) {
          console.error('Error polling analysis status:', error);
          clearInterval(pollInterval);
          setProcessing(false);
        }
      }, 10000);
      
      // Stop polling after 10 minutes max
      setTimeout(() => {
        clearInterval(pollInterval);
        setProcessing(false);
      }, 600000);
      
    } catch (error) {
      console.error('Failed to start batch analysis:', error);
      toast.error('Failed to start batch analysis');
      setProcessing(false);
    }
  };
  
  /**
   * Analyze a specific submission
   */
  const analyzeSubmission = async (submissionId) => {
    try {
      await api.post(`/handwriting/analyze/${submissionId}`);
      toast.success('Handwriting analysis started for submission');
      
      // Refresh data after a short delay
      setTimeout(() => {
        loadSimilarityData();
      }, 2000);
      
    } catch (error) {
      console.error('Failed to analyze submission:', error);
      toast.error('Failed to start handwriting analysis');
    }
  };
  
  /**
   * Delete analysis for a submission
   */
  const deleteAnalysis = async (submissionId) => {
    if (!confirm('Are you sure you want to delete this handwriting analysis?')) {
      return;
    }
    
    try {
      await api.delete(`/handwriting/analysis/${submissionId}`);
      toast.success('Handwriting analysis deleted');
      await loadSimilarityData(); // Refresh data
    } catch (error) {
      console.error('Failed to delete analysis:', error);
      toast.error('Failed to delete analysis');
    }
  };
  
  /**
   * Filter and sort flagged submissions
   */
  const getFilteredSubmissions = () => {
    if (!similarityData?.flaggedSubmissions) return [];
    
    let filtered = [...similarityData.flaggedSubmissions];
    
    // Apply status filter
    if (filterStatus === 'flagged') {
      filtered = filtered.filter(submission => submission.flaggedForReview);
    } else if (filterStatus === 'unique') {
      filtered = filtered.filter(submission => !submission.flaggedForReview);
    }
    
    // Apply sorting
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'similarity':
          return b.maxSimilarityScore - a.maxSimilarityScore;
        case 'student':
          return a.student.name.localeCompare(b.student.name);
        case 'date':
          return new Date(b.analysisDate) - new Date(a.analysisDate);
        default:
          return 0;
      }
    });
    
    return filtered;
  };
  
  // Load data on component mount and when threshold changes
  useEffect(() => {
    loadSimilarityData();
  }, [assignmentId, threshold]);
  
  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-gray-600">Loading handwriting analysis...</span>
      </div>
    );
  }
  
  const filteredSubmissions = getFilteredSubmissions();
  
  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-900">
            📝 Handwriting Analysis Dashboard
          </h2>
          <div className="flex space-x-3">
            <button
              onClick={startBatchAnalysis}
              disabled={processing}
              className={`px-4 py-2 rounded-md font-medium ${
                processing
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              } transition-colors`}
            >
              {processing ? (
                <>
                  <div className="inline-block animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Processing...
                </>
              ) : (
                '🔍 Start Batch Analysis'
              )}
            </button>
            <button
              onClick={loadSimilarityData}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors"
            >
              🔄 Refresh
            </button>
          </div>
        </div>
        
        {/* Summary Statistics */}
        {analysisStatus && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">
                {analysisStatus.summary.totalSubmissions}
              </div>
              <div className="text-sm text-blue-800">Total Submissions</div>
            </div>
            <div className="bg-yellow-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-yellow-600">
                {analysisStatus.summary.statusBreakdown.completed}
              </div>
              <div className="text-sm text-yellow-800">Analyzed</div>
            </div>
            <div className="bg-red-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-red-600">
                {similarityData?.summary.flaggedSubmissions || 0}
              </div>
              <div className="text-sm text-red-800">Flagged Submissions</div>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-green-600">
                {((similarityData?.summary.highestSimilarity || 0) * 100).toFixed(1)}%
              </div>
              <div className="text-sm text-green-800">Max Similarity</div>
            </div>
          </div>
        )}
        
        {/* Analysis Status Breakdown */}
        {analysisStatus && (
          <div className="bg-gray-50 p-4 rounded-lg">
            <h3 className="font-medium text-gray-900 mb-2">Analysis Progress</h3>
            <div className="flex space-x-4 text-sm">
              <span className="text-green-600">
                ✅ Completed: {analysisStatus.summary.statusBreakdown.completed}
              </span>
              <span className="text-yellow-600">
                ⏳ Processing: {analysisStatus.summary.statusBreakdown.processing}
              </span>
              <span className="text-gray-600">
                📋 Pending: {analysisStatus.summary.statusBreakdown.pending}
              </span>
              <span className="text-red-600">
                ❌ Failed: {analysisStatus.summary.statusBreakdown.failed}
              </span>
            </div>
          </div>
        )}
      </div>
      
      {/* Controls */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Similarity Threshold Control */}
          <SimilarityThresholdControl
            threshold={threshold}
            onChange={setThreshold}
            onApply={() => loadSimilarityData()}
          />
          
          {/* Filter Controls */}
          <div className="flex items-center space-x-4">
            <div>
              <label className="text-sm font-medium text-gray-700 mr-2">Filter:</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="border border-gray-300 rounded-md px-3 py-1 text-sm"
              >
                <option value="all">All Submissions</option>
                <option value="flagged">Flagged Only</option>
                <option value="unique">Unique Only</option>
              </select>
            </div>
            
            <div>
              <label className="text-sm font-medium text-gray-700 mr-2">Sort by:</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="border border-gray-300 rounded-md px-3 py-1 text-sm"
              >
                <option value="similarity">Similarity Score</option>
                <option value="student">Student Name</option>
                <option value="date">Analysis Date</option>
              </select>
            </div>
          </div>
        </div>
      </div>
      
      {/* Results */}
      <div className="space-y-4">
        {filteredSubmissions.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm border p-8 text-center">
            <div className="text-gray-400 text-lg mb-2">📊</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {filterStatus === 'flagged' ? 'No flagged submissions found' : 'No submissions to display'}
            </h3>
            <p className="text-gray-600">
              {analysisStatus?.summary.statusBreakdown.completed === 0
                ? 'Start batch analysis to analyze handwriting similarities.'
                : 'Try adjusting the similarity threshold or filters.'}
            </p>
          </div>
        ) : (
          filteredSubmissions.map((submission) => (
            <HandwritingAnalysisCard
              key={submission.submissionId}
              submission={submission}
              threshold={threshold}
              onAnalyze={() => analyzeSubmission(submission.submissionId)}
              onDelete={() => deleteAnalysis(submission.submissionId)}
            />
          ))
        )}
      </div>
      
      {/* Info Panel */}
      <div className="bg-blue-50 rounded-lg p-6 border border-blue-200">
        <h3 className="text-lg font-medium text-blue-900 mb-3">
          ℹ️ How Handwriting Analysis Works
        </h3>
        <div className="text-sm text-blue-800 space-y-2">
          <p>
            <strong>Feature Extraction:</strong> The system analyzes handwriting using HOG (edge patterns), 
            LBP (texture), CNN embeddings (deep learning), and statistical features.
          </p>
          <p>
            <strong>Similarity Scoring:</strong> Submissions are compared using cosine similarity and 
            other distance metrics to generate similarity scores from 0-100%.
          </p>
          <p>
            <strong>Classification:</strong> Based on similarity scores - Unique (&lt;60%), Similar (60-80%), 
            Highly Similar (80-90%), Potential Match (&gt;90%).
          </p>
          <p>
            <strong>Review Process:</strong> Flagged submissions require manual review to determine if 
            similarities indicate academic misconduct or are coincidental.
          </p>
        </div>
      </div>
    </div>
  );
};

export default HandwritingSimilarityDashboard;