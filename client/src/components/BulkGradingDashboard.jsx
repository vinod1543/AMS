/**
 * Bulk Grading Dashboard Component
 * 
 * Provides teachers with an efficient interface to grade multiple submissions
 * from a single page with auto-save, bulk operations, and analytics.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import AIDetectionBadge from './AIDetectionBadge';
import api from '../services/api';

const BulkGradingDashboard = () => {
  const { id: assignmentId } = useParams();
  const navigate = useNavigate();
  
  const [gradingData, setGradingData] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState({});
  const [autoSaveTimeouts, setAutoSaveTimeouts] = useState({});
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [viewingFile, setViewingFile] = useState(null);

  // Handle file viewing
  const handleFileView = async (submissionId, fileName) => {
    try {
      const response = await api.get(`/submissions/download/${submissionId}`, {
        responseType: 'blob'
      });
      
      const fileType = response.headers['content-type'] || '';
      const blob = new Blob([response.data], { type: fileType });
      const url = window.URL.createObjectURL(blob);
      
      // For PDFs and images, open in a new tab for viewing
      if (fileType.includes('pdf') || fileType.includes('image')) {
        window.open(url, '_blank');
      } else {
        // For other files, create download link
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.click();
      }
      
      // Clean up the object URL after a delay
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error('Failed to view file:', error);
      alert('Failed to view file');
    }
  };

  // Handle file download (separate function for explicit downloads)
  const handleFileDownload = async (submissionId, fileName) => {
    try {
      const response = await api.get(`/submissions/download/${submissionId}`, {
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download file:', error);
      alert('Failed to download file');
    }
  };

  // Fetch grading data
  const fetchGradingData = async () => {
    if (!assignmentId) {
      console.log('❌ No assignmentId provided');
      return;
    }
    
    console.log('🔍 Fetching grading data for assignment:', assignmentId);
    setLoading(true);
    setError(null);
    
    try {
      const response = await api.get(`/grading/${assignmentId}`);
      console.log('✅ Grading data received:', response.data);
      console.log('✅ Submissions data:', response.data.data.submissions);
      
      // Debug AI detection data for each submission
      if (response.data.data.submissions) {
        response.data.data.submissions.forEach((sub, index) => {
          console.log(`🔍 Submission ${index + 1} AI data:`, {
            fileName: sub.fileName,
            aiPercentage: sub.aiPercentage,
            aiConfidence: sub.aiConfidence,
            aiCategory: sub.aiCategory,
            aiRiskLevel: sub.aiRiskLevel
          });
        });
      }
      
      setGradingData(response.data.data);
      setSubmissions(response.data.data.submissions);
    } catch (err) {
      console.error('❌ Failed to fetch grading data:', err);
      setError(err.response?.data?.error || 'Failed to fetch grading data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    console.log('🚀 BulkGradingDashboard mounted with assignmentId:', assignmentId);
    fetchGradingData();
  }, [assignmentId]);

  // Auto-save functionality
  const autoSaveGrade = useCallback(async (submissionIndex, studentId, field, value) => {
    const key = `${studentId}-${field}`;
    
    // Clear existing timeout for this field
    if (autoSaveTimeouts[key]) {
      clearTimeout(autoSaveTimeouts[key]);
    }

    // Set loading state
    setAutoSaveStatus(prev => ({ ...prev, [key]: 'saving' }));

    // Create new timeout
    const timeoutId = setTimeout(async () => {
      try {
        const updateData = {
          assignmentId,
          studentId,
          [field]: value
        };

        await api.patch('/grading/autosave', updateData);
        
        setAutoSaveStatus(prev => ({ ...prev, [key]: 'saved' }));
        
        // Clear status after 2 seconds
        setTimeout(() => {
          setAutoSaveStatus(prev => {
            const newStatus = { ...prev };
            delete newStatus[key];
            return newStatus;
          });
        }, 2000);

      } catch (error) {
        console.error('Auto-save failed:', error);
        setAutoSaveStatus(prev => ({ ...prev, [key]: 'error' }));
      }
    }, 2000); // 2 second delay

    setAutoSaveTimeouts(prev => ({ ...prev, [key]: timeoutId }));
  }, [assignmentId, autoSaveTimeouts]);

  // Handle input changes
  const handleInputChange = (index, field, value) => {
    const updatedSubmissions = [...submissions];
    updatedSubmissions[index] = {
      ...updatedSubmissions[index],
      [field]: value
    };
    setSubmissions(updatedSubmissions);
    setHasUnsavedChanges(true);

    // Trigger auto-save
    autoSaveGrade(index, updatedSubmissions[index].studentId, field, value);
  };

  // Bulk save all changes
  const handleBulkSave = async () => {
    setSaving(true);
    
    try {
      const grades = submissions.map(submission => ({
        studentId: submission.studentId,
        marks: submission.marks,
        feedback: submission.feedback
      }));

      await api.patch('/grading/update', {
        assignmentId,
        grades
      });

      setHasUnsavedChanges(false);
      alert('All grades saved successfully!');
      
      // Refresh data
      await fetchGradingData();

    } catch (error) {
      console.error('Bulk save failed:', error);
      alert('Failed to save grades. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // Export grades to CSV
  const handleExportGrades = () => {
    const csvContent = [
      ['Student Name', 'Email', 'Marks', 'Feedback', 'AI %', 'Submitted At', 'Status'].join(','),
      ...submissions.map(sub => [
        `"${sub.studentName}"`,
        sub.studentEmail,
        sub.marks || '',
        `"${sub.feedback || ''}"`,
        sub.aiPercentage || '',
        new Date(sub.submittedAt).toLocaleDateString(),
        sub.graded ? 'Graded' : 'Pending'
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${gradingData?.assignmentTitle || 'assignment'}-grades.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  // Get auto-save status for a field
  const getAutoSaveStatus = (studentId, field) => {
    const key = `${studentId}-${field}`;
    return autoSaveStatus[key];
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading grading interface...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <div className="text-red-600 mb-4">
          <svg className="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.268 18.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Failed to Load Grading Data</h3>
        <p className="text-gray-600 mb-4">{error}</p>
        <Button onClick={fetchGradingData}>
          Try Again
        </Button>
      </div>
    );
  }

  if (!gradingData) {
    return <div>No data available</div>;
  }

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Bulk Grading</h1>
            <p className="text-gray-600 mt-1">{gradingData.assignmentTitle}</p>
          </div>
          <div className="flex items-center space-x-3">
            <Button variant="outline" onClick={handleExportGrades}>
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Export CSV
            </Button>
            <Button 
              onClick={handleBulkSave} 
              disabled={saving || !hasUnsavedChanges}
              className={hasUnsavedChanges ? 'bg-orange-600 hover:bg-orange-700' : ''}
            >
              {saving ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Saving...
                </>
              ) : hasUnsavedChanges ? (
                'Save All Changes'
              ) : (
                'All Saved'
              )}
            </Button>
          </div>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card className="p-4">
            <div className="text-2xl font-bold text-blue-600">{gradingData.statistics.totalSubmissions}</div>
            <div className="text-sm text-gray-600">Total Submissions</div>
          </Card>
          <Card className="p-4">
            <div className="text-2xl font-bold text-green-600">{gradingData.statistics.gradedSubmissions}</div>
            <div className="text-sm text-gray-600">Graded</div>
          </Card>
          <Card className="p-4">
            <div className="text-2xl font-bold text-orange-600">{gradingData.statistics.pendingGrading}</div>
            <div className="text-sm text-gray-600">Pending</div>
          </Card>
          <Card className="p-4">
            <div className="text-2xl font-bold text-purple-600">{gradingData.statistics.averageMarks}</div>
            <div className="text-sm text-gray-600">Average Marks</div>
          </Card>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
          <div 
            className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
            style={{ width: `${gradingData.statistics.gradingProgress}%` }}
          ></div>
        </div>
        <p className="text-sm text-gray-600 text-center">
          {gradingData.statistics.gradingProgress}% Complete
        </p>
      </div>

      {/* Grading Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Student
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  File
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  AI Detection
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Marks ({gradingData.assignmentMaxMarks})
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Feedback
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {submissions.map((submission, index) => (
                <tr key={submission.submissionId} className="hover:bg-gray-50">
                  {/* Student Info */}
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {submission.studentName}
                        </div>
                        <div className="text-sm text-gray-500">
                          {submission.studentEmail}
                        </div>
                        <div className="text-xs text-gray-400">
                          {new Date(submission.submittedAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* File Info */}
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {submission.fileName && (
                        <div className="space-y-1">
                          <button 
                            onClick={() => handleFileView(submission.submissionId, submission.fileName)}
                            className="text-blue-600 hover:text-blue-800 flex items-center"
                          >
                            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                            {submission.fileName}
                          </button>
                          <button 
                            onClick={() => handleFileDownload(submission.submissionId, submission.fileName)}
                            className="text-green-600 hover:text-green-800 flex items-center text-xs"
                          >
                            <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Download
                          </button>
                        </div>
                      )}
                    </div>
                    {submission.fileSize && (
                      <div className="text-xs text-gray-500">
                        {(submission.fileSize / 1024 / 1024).toFixed(2)} MB
                      </div>
                    )}
                  </td>

                  {/* AI Detection */}
                  <td className="px-6 py-4 whitespace-nowrap">
                    {submission.aiPercentage !== null && submission.aiPercentage !== undefined ? (
                      <AIDetectionBadge 
                        aiPercentage={submission.aiPercentage}
                        aiConfidence={submission.aiConfidence}
                        category={submission.aiCategory}
                        riskLevel={submission.aiRiskLevel}
                      />
                    ) : (
                      <Badge variant="gray">Not Analyzed</Badge>
                    )}
                  </td>

                  {/* Marks Input */}
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max={gradingData.assignmentMaxMarks}
                        value={submission.marks || ''}
                        onChange={(e) => handleInputChange(index, 'marks', e.target.value)}
                        className="w-20 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="0"
                      />
                      {getAutoSaveStatus(submission.studentId, 'marks') && (
                        <div className="absolute -top-6 left-0 text-xs">
                          {getAutoSaveStatus(submission.studentId, 'marks') === 'saving' && (
                            <span className="text-orange-600">Saving...</span>
                          )}
                          {getAutoSaveStatus(submission.studentId, 'marks') === 'saved' && (
                            <span className="text-green-600">✓ Saved</span>
                          )}
                          {getAutoSaveStatus(submission.studentId, 'marks') === 'error' && (
                            <span className="text-red-600">⚠ Error</span>
                          )}
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Feedback Input */}
                  <td className="px-6 py-4">
                    <div className="relative">
                      <textarea
                        value={submission.feedback || ''}
                        onChange={(e) => handleInputChange(index, 'feedback', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                        placeholder="Enter feedback..."
                        rows="2"
                      />
                      {getAutoSaveStatus(submission.studentId, 'feedback') && (
                        <div className="absolute -top-6 right-0 text-xs">
                          {getAutoSaveStatus(submission.studentId, 'feedback') === 'saving' && (
                            <span className="text-orange-600">Saving...</span>
                          )}
                          {getAutoSaveStatus(submission.studentId, 'feedback') === 'saved' && (
                            <span className="text-green-600">✓ Saved</span>
                          )}
                          {getAutoSaveStatus(submission.studentId, 'feedback') === 'error' && (
                            <span className="text-red-600">⚠ Error</span>
                          )}
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Status */}
                  <td className="px-6 py-4 whitespace-nowrap">
                    <Badge 
                      variant={submission.graded ? 'green' : 'yellow'}
                    >
                      {submission.graded ? 'Graded' : 'Pending'}
                    </Badge>
                    {submission.gradedAt && (
                      <div className="text-xs text-gray-500 mt-1">
                        {new Date(submission.gradedAt).toLocaleDateString()}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {submissions.length === 0 && (
          <div className="text-center py-12">
            <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Submissions Found</h3>
            <p className="text-gray-500">No students have submitted work for this assignment yet.</p>
          </div>
        )}
      </Card>
    </div>
  );
};

export default BulkGradingDashboard;