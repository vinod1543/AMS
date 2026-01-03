/**
 * AI Detection Dashboard Component
 * 
 * Provides comprehensive AI detection analytics and reporting for assignments.
 * Allows teachers to view AI analysis results, flagged submissions, and detailed reports.
 */

import React, { useState, useEffect } from 'react';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import AIDetectionBadge from './AIDetectionBadge';
import api from '../services/api';

const AIDetectionDashboard = ({ assignmentId, assignmentTitle }) => {
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [threshold, setThreshold] = useState(70);
  const [includeDetails, setIncludeDetails] = useState(false);
  const [batchProcessing, setBatchProcessing] = useState(false);

  // Fetch AI detection report
  const fetchReport = async () => {
    if (!assignmentId) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const response = await api.get(`/ai-detection/report/${assignmentId}`, {
        params: { threshold, includeDetails }
      });
      
      setReportData(response.data.data);
    } catch (err) {
      console.error('Failed to fetch AI detection report:', err);
      setError(err.response?.data?.error || 'Failed to fetch AI detection report');
    } finally {
      setLoading(false);
    }
  };

  // Batch analyze submissions that haven't been analyzed yet
  const handleBatchAnalysis = async () => {
    if (!reportData || batchProcessing) return;
    
    setBatchProcessing(true);
    
    try {
      // Find submissions that haven't been analyzed (no aiPercentage)
      const unanalyzedSubmissions = reportData.submissions.filter(
        sub => sub.aiPercentage === null || sub.aiPercentage === undefined
      );
      
      if (unanalyzedSubmissions.length === 0) {
        alert('All submissions have already been analyzed for AI content.');
        return;
      }
      
      const submissionIds = unanalyzedSubmissions.map(sub => sub.submissionId);
      
      const response = await api.post('/ai-detection/batch', {
        assignmentId,
        submissionIds
      });
      
      const { processed, failed } = response.data.data;
      
      if (processed > 0) {
        alert(`Successfully analyzed ${processed} submissions${failed > 0 ? `, ${failed} failed` : ''}.`);
        // Refresh the report
        await fetchReport();
      } else {
        alert('No submissions were successfully analyzed.');
      }
      
    } catch (err) {
      console.error('Batch analysis failed:', err);
      alert(err.response?.data?.error || 'Batch analysis failed');
    } finally {
      setBatchProcessing(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [assignmentId, threshold, includeDetails]);

  if (loading && !reportData) {
    return (
      <Card className="p-6">
        <div className="animate-pulse">
          <div className="w-1/4 h-4 mb-4 bg-gray-200 rounded"></div>
          <div className="space-y-3">
            <div className="h-4 bg-gray-200 rounded"></div>
            <div className="w-5/6 h-4 bg-gray-200 rounded"></div>
            <div className="w-4/6 h-4 bg-gray-200 rounded"></div>
          </div>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-6">
        <div className="text-center">
          <div className="mb-4 text-red-600">❌ {error}</div>
          <Button onClick={fetchReport} variant="outline">
            Try Again
          </Button>
        </div>
      </Card>
    );
  }

  if (!reportData) {
    return null;
  }

  const { summary, submissions, totalSubmissions, analyzedSubmissions, pendingAnalysis } = reportData;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">AI Detection Report</h2>
          <p className="mt-1 text-gray-600">{assignmentTitle}</p>
        </div>
        
        <div className="flex items-center space-x-4">
          {/* Threshold Control */}
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-gray-700">
              Flag Threshold:
            </label>
            <select
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="px-3 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value={50}>50%</option>
              <option value={60}>60%</option>
              <option value={70}>70%</option>
              <option value={80}>80%</option>
            </select>
          </div>
          
          {/* Batch Analysis Button */}
          {pendingAnalysis > 0 && (
            <Button
              onClick={handleBatchAnalysis}
              disabled={batchProcessing}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {batchProcessing ? (
                <>
                  <div className="w-4 h-4 mr-2 border-b-2 border-white rounded-full animate-spin"></div>
                  Analyzing...
                </>
              ) : (
                `Analyze ${pendingAnalysis} Submissions`
              )}
            </Button>
          )}
          
          {/* Refresh Button */}
          <Button
            onClick={fetchReport}
            variant="outline"
            disabled={loading}
          >
            {loading ? (
              <div className="w-4 h-4 border-b-2 border-gray-600 rounded-full animate-spin"></div>
            ) : (
              '🔄 Refresh'
            )}
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <Card className="p-4">
          <div className="text-2xl font-bold text-gray-900">{totalSubmissions}</div>
          <div className="text-sm text-gray-600">Total Submissions</div>
        </Card>
        
        <Card className="p-4">
          <div className="text-2xl font-bold text-blue-600">{analyzedSubmissions}</div>
          <div className="text-sm text-gray-600">Analyzed</div>
          {pendingAnalysis > 0 && (
            <div className="mt-1 text-xs text-orange-600">
              {pendingAnalysis} pending
            </div>
          )}
        </Card>
        
        <Card className="p-4">
          <div className="text-2xl font-bold text-red-600">{summary.flaggedCount}</div>
          <div className="text-sm text-gray-600">
            Flagged ({summary.flaggedPercentage}%)
          </div>
        </Card>
        
        <Card className="p-4">
          <div className="text-2xl font-bold text-purple-600">
            {summary.averageAIPercentage}%
          </div>
          <div className="text-sm text-gray-600">Average AI %</div>
        </Card>
      </div>

      {/* Risk Level Breakdown */}
      <Card className="p-6">
        <h3 className="mb-4 text-lg font-semibold text-gray-900">Risk Level Distribution</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="p-4 text-center rounded-lg bg-green-50">
            <div className="text-2xl font-bold text-green-600">{summary.lowRiskCount}</div>
            <div className="text-sm text-green-700">Low Risk (0-25%)</div>
          </div>
          <div className="p-4 text-center rounded-lg bg-yellow-50">
            <div className="text-2xl font-bold text-yellow-600">{summary.mediumRiskCount}</div>
            <div className="text-sm text-yellow-700">Medium Risk (26-70%)</div>
          </div>
          <div className="p-4 text-center rounded-lg bg-red-50">
            <div className="text-2xl font-bold text-red-600">{summary.highRiskCount}</div>
            <div className="text-sm text-red-700">High Risk (71-100%)</div>
          </div>
        </div>
      </Card>

      {/* Submissions List */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Submission Analysis</h3>
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-gray-700">
              Show Details:
            </label>
            <input
              type="checkbox"
              checked={includeDetails}
              onChange={(e) => setIncludeDetails(e.target.checked)}
              className="text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
          </div>
        </div>
        
        {submissions.length === 0 ? (
          <div className="py-8 text-center text-gray-500">
            No submissions found for this assignment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                    Student
                  </th>
                  <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                    AI Detection
                  </th>
                  <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                    Status
                  </th>
                  <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                    Submitted
                  </th>
                  {includeDetails && (
                    <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                      Details
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {submissions.map((submission) => (
                  <tr key={submission.submissionId} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {submission.studentName}
                        </div>
                        <div className="text-sm text-gray-500">
                          {submission.studentEmail}
                        </div>
                      </div>
                    </td>
                    
                    <td className="px-6 py-4 whitespace-nowrap">
                      {submission.aiPercentage !== null ? (
                        <div className="flex items-center space-x-2">
                          <AIDetectionBadge
                            aiPercentage={submission.aiPercentage}
                            aiConfidence={submission.confidence}
                            category={submission.category}
                            riskLevel={submission.riskLevel}
                            size="sm"
                          />
                          {submission.flagged && (
                            <Badge variant="destructive" className="text-xs">
                              ⚠ AI-Assisted Submission
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <Badge variant="secondary" className="text-xs">
                          Not Analyzed
                        </Badge>
                      )}
                    </td>
                    
                    <td className="px-6 py-4 whitespace-nowrap">
                      {submission.flagged ? (
                        <Badge variant="destructive">Flagged for Review</Badge>
                      ) : submission.aiPercentage !== null ? (
                        <Badge variant="secondary">Normal</Badge>
                      ) : (
                        <Badge variant="outline">Pending Analysis</Badge>
                      )}
                    </td>
                    
                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                      {new Date(submission.submittedAt).toLocaleDateString()}
                    </td>
                    
                    {includeDetails && submission.details && (
                      <td className="px-6 py-4 text-xs text-gray-500 whitespace-nowrap">
                        <div>Method: {submission.details.extractionMethod}</div>
                        <div>Words: {submission.details.wordCount}</div>
                        <div>Model: {submission.details.modelUsed}</div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      
      {/* Report Metadata */}
      <div className="text-xs text-center text-gray-500">
        Report generated on {new Date(reportData.generatedAt).toLocaleString()}
        {reportData.threshold && ` • Flagging threshold: ${reportData.threshold}%`}
      </div>
    </div>
  );
};

export default AIDetectionDashboard;