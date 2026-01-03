/**
 * Assignment Handwriting Analysis Page
 * 
 * Dedicated page for viewing and managing handwriting analysis for a specific assignment
 * Features:
 * - Full handwriting similarity dashboard
 * - Assignment context and details
 * - Navigation back to assignment
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import HandwritingCheckerDashboard from '../components/HandwritingChecker/HandwritingCheckerDashboard';

const AssignmentHandwritingAnalysis = () => {
  const { id: assignmentId } = useParams(); // Fix: use 'id' from route params
  const navigate = useNavigate();
  const [assignment, setAssignment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  /**
   * Load assignment details
   */
  useEffect(() => {
    const fetchAssignment = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/assignments/${assignmentId}`);
        setAssignment(response.data);
      } catch (error) {
        console.error('Failed to load assignment:', error);
        setError('Failed to load assignment details');
      } finally {
        setLoading(false);
      }
    };
    
    if (assignmentId) {
      fetchAssignment();
    }
  }, [assignmentId]);
  
  /**
   * Handle viewing specific submission
   */
  const handleViewSubmission = (submissionId) => {
    navigate(`/assignment/${assignmentId}/submissions`, { 
      state: { highlightSubmission: submissionId } 
    });
  };
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-gray-600">Loading assignment details...</span>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-500 text-lg mb-4">⚠️ {error}</div>
          <Link 
            to="/teacher-dashboard" 
            className="text-blue-600 hover:text-blue-800"
          >
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }
  
  if (!assignment) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-gray-500 text-lg mb-4">Assignment not found</div>
          <Link 
            to="/teacher-dashboard" 
            className="text-blue-600 hover:text-blue-800"
          >
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link 
                to="/teacher-dashboard"
                className="text-gray-500 hover:text-gray-700 transition-colors"
              >
                ← Back to Dashboard
              </Link>
              <div className="border-l border-gray-300 pl-4">
                <h1 className="text-2xl font-bold text-gray-900">
                  Handwriting Analysis
                </h1>
                <p className="text-gray-600">
                  {assignment.title}
                </p>
              </div>
            </div>
            
            <div className="flex space-x-3">
              <Link
                to={`/assignment/${assignmentId}/submissions`}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                📊 View All Submissions
              </Link>
              <Link
                to={`/edit-assignment/${assignmentId}`}
                className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
              >
                ✏️ Edit Assignment
              </Link>
            </div>
          </div>
        </div>
      </div>
      
      {/* Assignment Info */}
      <div className="max-w-7xl mx-auto px-6 py-4">
        <div className="bg-white rounded-lg shadow-sm border p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="font-medium text-gray-700">Due Date:</span>
              <div className="text-gray-600">
                {new Date(assignment.dueAt).toLocaleDateString()} at{' '}
                {new Date(assignment.dueAt).toLocaleTimeString()}
              </div>
            </div>
            <div>
              <span className="font-medium text-gray-700">Students:</span>
              <div className="text-gray-600">
                {assignment.studentIds?.length || 0} assigned
              </div>
            </div>
            <div>
              <span className="font-medium text-gray-700">Created:</span>
              <div className="text-gray-600">
                {new Date(assignment.createdAt).toLocaleDateString()}
              </div>
            </div>
            <div>
              <span className="font-medium text-gray-700">File:</span>
              <div className="text-gray-600">
                {assignment.fileName || 'No file attached'}
              </div>
            </div>
          </div>
          
          {assignment.description && (
            <div className="mt-4 pt-4 border-t border-gray-200">
              <span className="font-medium text-gray-700">Description:</span>
              <p className="text-gray-600 mt-1">{assignment.description}</p>
            </div>
          )}
        </div>
      </div>
      
      {/* Handwriting Analysis Dashboard */}
      <div className="pb-8">
        <HandwritingCheckerDashboard 
          assignmentId={assignmentId}
          onViewSubmission={handleViewSubmission}
        />
      </div>
    </div>
  );
};

export default AssignmentHandwritingAnalysis;