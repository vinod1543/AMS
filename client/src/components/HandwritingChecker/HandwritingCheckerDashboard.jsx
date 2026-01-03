/**
 * Handwriting Checker Dashboard Component
 * Displays handwriting analysis results and similarity matches for teacher review
 */

import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent
} from '../ui/Card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '../ui/Table';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { AlertTriangle, Eye, RefreshCw, Users, FileText, Flag } from 'lucide-react';
import HandwritingCompareModal from './HandwritingCompareModal';
import api from '../../services/api';

const HandwritingCheckerDashboard = ({ assignmentId: propAssignmentId }) => {
  const { id: paramAssignmentId } = useParams();
  const assignmentId = propAssignmentId || paramAssignmentId; // Use prop if provided, otherwise use URL param
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [assignmentData, setAssignmentData] = useState(null);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    if (assignmentId) {
      fetchAssignmentSummary();
    }
  }, [assignmentId]);

  const fetchAssignmentSummary = async () => {
    try {
      setLoading(true);
      console.log('Fetching handwriting summary for assignment:', assignmentId);
      
      // First, let's check if there are any submissions at all
      try {
        const submissionsResponse = await api.get(`/submissions/assignment/${assignmentId}`);
        console.log('📋 Regular submissions found:', submissionsResponse.data.length);
        submissionsResponse.data.forEach((sub, index) => {
          console.log(`  ${index + 1}. ${sub.studentId} - ${sub.fileName || 'No file'} - ${sub.submittedAt}`);
        });
      } catch (subError) {
        console.log('📋 No regular submissions found or error:', subError.response?.status);
      }
      
      // Now try handwriting analysis
      const response = await api.get(`/handwriting/assignment-summary/${assignmentId}`);
      console.log('Handwriting API response:', response.data);
      setAssignmentData(response.data);
    } catch (error) {
      console.error('Failed to fetch assignment summary:', error);
      console.error('Error status:', error.response?.status);
      console.error('Error data:', error.response?.data);
      
      // Handle the case where there are no submissions or assignment not found
      if (error.response?.status === 404) {
        setAssignmentData({ 
          summary: { totalSubmissions: 0, analyzedSubmissions: 0 }, 
          analyses: [] 
        });
      } else {
        // For any other error, set a default no-submissions state
        setAssignmentData({ 
          summary: { totalSubmissions: 0, analyzedSubmissions: 0 }, 
          analyses: [],
          error: error.message || 'Failed to load handwriting analysis'
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBatchAnalysis = async () => {
    try {
      setAnalyzing(true);
      await api.post(`/handwriting/batch-analyze/${assignmentId}`);
      
      // Refresh data after analysis
      await fetchAssignmentSummary();
      
      // Check for similarities
      await api.get(`/handwriting/check-similarity/${assignmentId}`);
      await fetchAssignmentSummary();
      
    } catch (error) {
      console.error('Batch analysis failed:', error);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleViewComparison = (submission) => {
    setSelectedMatch(submission);
    setShowModal(true);
  };

  const getStatusBadge = (status, flagged, maxSimilarity) => {
    if (flagged || maxSimilarity > 0.8) {
      return <Badge variant="destructive" className="flex items-center gap-1">
        <Flag className="h-3 w-3" />
        Flagged
      </Badge>;
    }
    
    if (maxSimilarity > 0.6) {
      return <Badge variant="warning" className="flex items-center gap-1">
        <AlertTriangle className="h-3 w-3" />
        Review Needed
      </Badge>;
    }
    
    if (status === 'COMPLETED') {
      return <Badge variant="success">✅ Unique</Badge>;
    }
    
    return <Badge variant="secondary">{status}</Badge>;
  };

  const getSimilarityColor = (similarity) => {
    if (similarity > 0.85) return 'text-red-600 font-bold';
    if (similarity > 0.75) return 'text-orange-600 font-semibold';
    return 'text-green-600';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <RefreshCw className="h-6 w-6 animate-spin mr-2" />
        <span>Loading handwriting analysis...</span>
      </div>
    );
  }

  if (!assignmentData) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="text-center py-8">
            <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Data Available</h3>
            <p className="text-gray-600 mb-4">Unable to load handwriting analysis data for this assignment.</p>
            <Button onClick={fetchAssignmentSummary}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { summary, analyses = [] } = assignmentData;

  // Check if there are no submissions at all for this assignment
  if (summary && summary.totalSubmissions === 0) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="text-center py-8">
            <Users className="h-12 w-12 text-blue-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Submissions Yet</h3>
            <p className="text-gray-600 mb-4">
              Students haven't submitted their assignments yet. Ask students to submit their work first.
            </p>
            <div className="text-sm text-gray-500 mb-4">
              <p>• {assignmentData?.assignment?.studentsAssigned || 'Students'} assigned to this assignment</p>
              <p>• Handwriting analysis requires submitted files</p>
              <p>• Analysis will run automatically after submissions</p>
            </div>
            <Button onClick={fetchAssignmentSummary} variant="outline">
              <RefreshCw className="h-4 w-4 mr-2" />
              Check Again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Handwriting Analysis</h1>
          <p className="text-gray-600">{summary?.assignmentTitle || 'Assignment Analysis'}</p>
        </div>
        <div className="flex gap-2">
          <Button 
            onClick={fetchAssignmentSummary}
            variant="outline"
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button 
            onClick={handleBatchAnalysis}
            disabled={analyzing}
          >
            {analyzing ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <FileText className="h-4 w-4 mr-2" />
                Analyze All
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center">
              <Users className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Submissions</p>
                <p className="text-2xl font-bold text-gray-900">{summary?.totalSubmissions || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center">
              <FileText className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Analyzed</p>
                <p className="text-2xl font-bold text-gray-900">{summary?.analyzedSubmissions || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center">
              <AlertTriangle className="h-8 w-8 text-orange-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Flagged</p>
                <p className="text-2xl font-bold text-gray-900">
                  {analyses.filter(a => a.flagged).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center">
              <Flag className="h-8 w-8 text-red-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Pending Review</p>
                <p className="text-2xl font-bold text-gray-900">
                  {summary?.statusBreakdown?.PENDING || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Submissions Table */}
      <Card>
        <CardHeader>
          <CardTitle>Submission Analysis Results</CardTitle>
        </CardHeader>
        <CardContent>
          {analyses.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Submissions Analyzed</h3>
              <p className="text-gray-600 mb-4">Run the analysis to check for handwriting similarities.</p>
              <Button onClick={handleBatchAnalysis} disabled={analyzing}>
                <FileText className="h-4 w-4 mr-2" />
                Start Analysis
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student Name</TableHead>
                  <TableHead>Submission Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Max Similarity</TableHead>
                  <TableHead>Matches Found</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {analyses.map((analysis) => (
                  <TableRow key={analysis.studentId}>
                    <TableCell className="font-medium">
                      {analysis.studentName}
                    </TableCell>
                    <TableCell>
                      {new Date(analysis.analyzedAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(analysis.status, analysis.flagged, analysis.maxSimilarity)}
                    </TableCell>
                    <TableCell>
                      <span className={getSimilarityColor(analysis.maxSimilarity)}>
                        {(analysis.maxSimilarity * 100).toFixed(1)}%
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {analysis.matchesCount} matches
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {analysis.maxSimilarity > 0.6 && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleViewComparison(analysis)}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          View Details
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Comparison Modal */}
      {showModal && selectedMatch && (
        <HandwritingCompareModal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          matchData={selectedMatch}
          assignmentId={assignmentId}
        />
      )}
    </div>
  );
};

export default HandwritingCheckerDashboard;