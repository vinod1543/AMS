/**
 * Handwriting Compare Modal Component
 * Shows side-by-side comparison of similar handwriting samples with detailed analysis
 */

import React, { useState, useEffect } from 'react';
import { X, FileText, AlertTriangle, CheckCircle } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import api from '../../services/api';

const HandwritingCompareModal = ({ isOpen, onClose, matchData, assignmentId }) => {
  const [similarityData, setSimilarityData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen && assignmentId) {
      fetchSimilarityData();
    }
  }, [isOpen, assignmentId]);

  const fetchSimilarityData = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/handwriting/check-similarity/${assignmentId}`);
      
      // Find matches for the selected student
      const studentMatches = response.data.similarityMatches?.filter(match => 
        match.student1.id === matchData.studentId || match.student2.id === matchData.studentId
      ) || [];
      
      setSimilarityData({
        ...response.data,
        studentMatches
      });
    } catch (error) {
      console.error('Failed to fetch similarity data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getSimilarityColor = (similarity) => {
    if (similarity > 0.85) return 'bg-red-100 text-red-800 border-red-200';
    if (similarity > 0.75) return 'bg-orange-100 text-orange-800 border-orange-200';
    return 'bg-green-100 text-green-800 border-green-200';
  };

  const getSimilarityIcon = (similarity) => {
    if (similarity > 0.85) return <AlertTriangle className="w-4 h-4" />;
    if (similarity > 0.75) return <AlertTriangle className="w-4 h-4" />;
    return <CheckCircle className="w-4 h-4" />;
  };

  const getSimilarityStatus = (similarity) => {
    if (similarity > 0.85) return 'High Similarity';
    if (similarity > 0.75) return 'Moderate Similarity';
    return 'Low Similarity';
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
      <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Handwriting Similarity Analysis</h2>
            <p className="text-gray-600">Detailed comparison for {matchData.studentName}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-b-2 border-blue-600 rounded-full animate-spin"></div>
              <span className="ml-3">Loading similarity data...</span>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Summary */}
              <div className="p-4 rounded-lg bg-gray-50">
                <h3 className="mb-3 font-semibold text-gray-900">Analysis Summary</h3>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-blue-600">{similarityData?.studentMatches?.length || 0}</p>
                    <p className="text-sm text-gray-600">Matches Found</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-red-600">
                      {(matchData.maxSimilarity * 100).toFixed(1)}%
                    </p>
                    <p className="text-sm text-gray-600">Highest Similarity</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-orange-600">
                      {similarityData?.studentMatches?.filter(m => 
                        m.matchType === 'EXACT_DUPLICATE' || m.matchType === 'HIGH_SIMILARITY'
                      ).length || 0}
                    </p>
                    <p className="text-sm text-gray-600">High Risk</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-green-600">
                      {similarityData?.studentMatches?.filter(m => 
                        m.matchType === 'MODERATE_SIMILARITY'
                      ).length || 0}
                    </p>
                    <p className="text-sm text-gray-600">Moderate Risk</p>
                  </div>
                </div>
              </div>

              {/* Similarity Matches */}
              {similarityData?.studentMatches?.length > 0 ? (
                <div className="space-y-4">
                  <h3 className="font-semibold text-gray-900">Similar Submissions</h3>
                  {similarityData.studentMatches.map((match, index) => {
                    const otherStudent = match.student1.id === matchData.studentId ? match.student2 : match.student1;
                    const similarity = match.similarityScore;
                    
                    return (
                      <div key={index} className="p-4 border rounded-lg">
                        {/* Match Header */}
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center space-x-3">
                            <FileText className="w-5 h-5 text-gray-400" />
                            <div>
                              <h4 className="font-semibold text-gray-900">{otherStudent.name}</h4>
                              <p className="text-sm text-gray-600">{otherStudent.email}</p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Badge className={`${getSimilarityColor(similarity)} border`}>
                              {getSimilarityIcon(similarity)}
                              <span className="ml-1">{(similarity * 100).toFixed(1)}%</span>
                            </Badge>
                            <Badge variant={
                              match.matchType === 'EXACT_DUPLICATE' || match.matchType === 'HIGH_SIMILARITY' 
                                ? 'destructive' : 'warning'
                            }>
                              {getSimilarityStatus(similarity)}
                            </Badge>
                          </div>
                        </div>

                        {/* Page Matches */}
                        {match.pageMatches && match.pageMatches.length > 0 && (
                          <div className="space-y-2">
                            <h5 className="text-sm font-medium text-gray-700">Page-by-Page Analysis:</h5>
                            <div className="grid gap-2">
                              {match.pageMatches.map((pageMatch, pageIndex) => (
                                <div key={pageIndex} className="flex items-center justify-between p-2 rounded bg-gray-50">
                                  <span className="text-sm text-gray-600">
                                    Page {pageMatch.page1} ↔ Page {pageMatch.page2}
                                  </span>
                                  <Badge className={`${getSimilarityColor(pageMatch.similarity)} border text-xs`}>
                                    {(pageMatch.similarity * 100).toFixed(1)}%
                                  </Badge>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Confidence Score */}
                        <div className="pt-3 mt-3 border-t border-gray-200">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600">Confidence Level:</span>
                            <div className="flex items-center space-x-2">
                              <div className="w-24 h-2 bg-gray-200 rounded-full">
                                <div 
                                  className="h-2 bg-blue-600 rounded-full" 
                                  style={{ width: `${(match.confidence || 0.8) * 100}%` }}
                                ></div>
                              </div>
                              <span className="font-medium text-gray-900">
                                {((match.confidence || 0.8) * 100).toFixed(0)}%
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-8 text-center">
                  <CheckCircle className="w-12 h-12 mx-auto mb-4 text-green-500" />
                  <h3 className="mb-2 text-lg font-semibold text-gray-900">No Significant Matches</h3>
                  <p className="text-gray-600">This submission appears to have unique handwriting characteristics.</p>
                </div>
              )}

              {/* Technical Details */}
              <div className="p-4 rounded-lg bg-blue-50">
                <h3 className="mb-3 font-semibold text-gray-900">Analysis Details</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Analysis Method:</span>
                    <span className="ml-2 text-gray-900">TensorFlow.js + OpenCV</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Comparison Algorithm:</span>
                    <span className="ml-2 text-gray-900">Cosine Similarity</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Feature Dimensions:</span>
                    <span className="ml-2 text-gray-900">1280-dimensional embeddings</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Threshold Used:</span>
                    <span className="ml-2 text-gray-900">75% similarity</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end p-6 space-x-3 border-t bg-gray-50">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button 
            onClick={() => {
              // TODO: Implement action to mark as reviewed
              console.log('Mark as reviewed:', matchData.studentId);
            }}
          >
            Mark as Reviewed
          </Button>
        </div>
      </div>
    </div>
  );
};

export default HandwritingCompareModal;