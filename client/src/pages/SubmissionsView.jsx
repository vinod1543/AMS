import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import DocumentViewer from '../components/DocumentViewer';
import AIDetectionDashboard from '../components/AIDetectionDashboard';
import AIDetectionBadge from '../components/AIDetectionBadge';
import { Badge } from '../components/ui/Badge';

const SubmissionsView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [assignment, setAssignment] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [handwritingAnalysis, setHandwritingAnalysis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [gradingSubmission, setGradingSubmission] = useState(null);
  const [viewingText, setViewingText] = useState(null);
  const [viewingDocument, setViewingDocument] = useState(null);
  const [gradeForm, setGradeForm] = useState({ grade: '', feedback: '' });
  const [activeTab, setActiveTab] = useState('submissions'); // 'submissions', 'ai-detection', or 'bulk-grading'

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [assignmentsRes, submissionsRes] = await Promise.all([
        api.get('/assignments'),
        api.get(`/submissions/by-assignment/${id}`)
      ]);
      
      const foundAssignment = assignmentsRes.data.find(a => a._id === id);
      setAssignment(foundAssignment);
      
      console.log('=== FRONTEND SUBMISSIONS DATA ===');
      console.log('Submissions received:', submissionsRes.data);
      submissionsRes.data.forEach((sub, index) => {
        console.log(`Submission ${index + 1}:`, {
          id: sub._id,
          student: sub.studentId?.name,
          fileName: sub.fileName,
          filePath: sub.filePath,
          contentText: sub.contentText ? 'Has text' : 'No text'
        });
      });
      
      setSubmissions(submissionsRes.data);
      
      // Fetch handwriting analysis for plagiarism detection
      try {
        const handwritingRes = await api.get(`/handwriting/assignment-summary/${id}`);
        console.log('Handwriting analysis data:', handwritingRes.data);
        setHandwritingAnalysis(handwritingRes.data.analyses || []);
      } catch (handwritingError) {
        console.log('No handwriting analysis available:', handwritingError);
        setHandwritingAnalysis([]);
      }
      
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const openGradeModal = (submission) => {
    setGradingSubmission(submission);
    setGradeForm({
      grade: submission.grade || '',
      feedback: submission.feedback || ''
    });
  };

  const closeGradeModal = () => {
    setGradingSubmission(null);
    setGradeForm({ grade: '', feedback: '' });
  };

  const handleGradeSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/submissions/item/${gradingSubmission._id}/grade`, gradeForm);
      fetchData(); // Refresh submissions
      closeGradeModal();
    } catch (error) {
      console.error('Error grading submission:', error);
      alert('Error grading submission');
    }
  };

  // Get handwriting similarity info for a submission
  const getHandwritingSimilarity = (submission) => {
    console.log('=== getHandwritingSimilarity DEBUG ===');
    console.log('handwritingAnalysis state:', handwritingAnalysis);
    console.log('handwritingAnalysis type:', typeof handwritingAnalysis);
    console.log('handwritingAnalysis length:', handwritingAnalysis?.length);
    
    if (!handwritingAnalysis || handwritingAnalysis.length === 0) {
      console.log('No handwriting analysis data available');
      return null;
    }
    
    console.log('Looking for similarity data for submission:', {
      submissionId: submission._id,
      studentName: submission.student || submission.studentId?.name,
      email: submission.studentId?.email
    });
    
    console.log('Available handwriting analyses:');
    handwritingAnalysis.forEach((analysis, index) => {
      console.log(`  ${index + 1}. Student: ${analysis.studentName}, Email: ${analysis.studentEmail}, ID: ${analysis.studentId}, Flagged: ${analysis.flagged}, MaxSim: ${analysis.maxSimilarity}`);
    });
    
    // Try multiple ways to match the submission with handwriting analysis
    const analysis = handwritingAnalysis.find(analysisItem => {
      // Handle both cases: submission.student (string) and submission.studentId (object)
      const submissionStudentName = submission.student || submission.studentId?.name;
      const submissionStudentId = submission.studentId?._id;
      const submissionStudentEmail = submission.studentId?.email;
      
      const matchById = analysisItem.studentId === submissionStudentId;
      const matchByName = analysisItem.studentName?.toLowerCase() === submissionStudentName?.toLowerCase();
      const matchByEmail = analysisItem.studentEmail === submissionStudentEmail;
      
      // For exact matching, prioritize email + name combination over just name
      const exactMatch = (matchByEmail && matchByName) || matchById;
      
      console.log('Matching attempt:', {
        analysisStudentId: analysisItem.studentId,
        analysisStudentName: analysisItem.studentName,
        analysisStudentEmail: analysisItem.studentEmail,
        submissionStudentId: submissionStudentId,
        submissionStudentName: submissionStudentName,
        submissionStudentEmail: submissionStudentEmail,
        matchById,
        matchByName,
        matchByEmail,
        exactMatch
      });
      
      // Return exact match first, fallback to name or ID match only if email is not available
      return exactMatch || (matchByName && !submissionStudentEmail) || (matchById && !submissionStudentEmail);
    });
    
    if (!analysis) {
      console.log('No handwriting analysis found for this submission - no plagiarism alert will be shown');
      return null;
    }
    
    console.log('Found handwriting analysis:', analysis);
    console.log('Analysis structure details:');
    console.log('- studentId:', analysis.studentId);
    console.log('- studentName:', analysis.studentName); 
    console.log('- maxSimilarity:', analysis.maxSimilarity);
    console.log('- similarities array:', analysis.similarities);
    console.log('- matches array:', analysis.matches);
    console.log('- flagged:', analysis.flagged);
    
    // Only show plagiarism alerts if we have concrete evidence of cross-student similarity
    let crossStudentMatches = [];
    let maxCrossStudentSimilarity = 0;
    
    // Method 1: Check if this analysis has specific similarity data with other students
    if (analysis.similarities && Array.isArray(analysis.similarities)) {
      console.log('Using similarities array for matching');
      crossStudentMatches = analysis.similarities.filter(sim => {
        const isDifferentStudent = sim.studentId !== analysis.studentId;
        const isHighSimilarity = sim.similarity > 0.5;
        console.log(`Similarity check: ${sim.studentName} (${sim.similarity}) - different student: ${isDifferentStudent}, high similarity: ${isHighSimilarity}`);
        return isDifferentStudent && isHighSimilarity;
      });
      
      maxCrossStudentSimilarity = crossStudentMatches.length > 0 
        ? Math.max(...crossStudentMatches.map(m => m.similarity))
        : 0;
    } 
    // Method 2: Check if this analysis has specific matches data with other students
    else if (analysis.matches && Array.isArray(analysis.matches)) {
      console.log('Using matches array for matching');
      crossStudentMatches = analysis.matches.filter(match => {
        const isDifferentStudent = match.studentId !== analysis.studentId;
        console.log(`Match check: ${match.studentName} - different student: ${isDifferentStudent}`);
        return isDifferentStudent;
      });
      
      maxCrossStudentSimilarity = crossStudentMatches.length > 0 ? analysis.maxSimilarity : 0;
    }
    // Method 3: Conservative fallback - only if we can confirm actual cross-student plagiarism
    else if (analysis.flagged && analysis.maxSimilarity > 0.8) {
      console.log('Using conservative fallback matching logic');
      
      // Only consider this a cross-student match if there's exactly ONE other student 
      // with the same high similarity (indicating they plagiarized from each other)
      const otherFlaggedStudents = handwritingAnalysis.filter(a => {
        const isDifferentStudent = a.studentId !== analysis.studentId;
        const hasSameHighSimilarity = a.flagged && Math.abs(a.maxSimilarity - analysis.maxSimilarity) < 0.1;
        
        console.log(`Conservative check: ${a.studentName} - Different: ${isDifferentStudent}, Same high similarity: ${hasSameHighSimilarity} (${a.maxSimilarity} vs ${analysis.maxSimilarity})`);
        
        return isDifferentStudent && hasSameHighSimilarity;
      });
      
      // Only show match if there's exactly one other student with matching similarity
      // This prevents false positives where multiple unrelated students happen to be flagged
      if (otherFlaggedStudents.length === 1) {
        crossStudentMatches = [{
          studentName: otherFlaggedStudents[0].studentName,
          similarity: analysis.maxSimilarity
        }];
        maxCrossStudentSimilarity = analysis.maxSimilarity;
        console.log(`Confirmed legitimate plagiarism between ${analysis.studentName} and ${otherFlaggedStudents[0].studentName}`);
      } else if (otherFlaggedStudents.length > 1) {
        console.log(`Multiple students flagged - need more specific similarity data to determine exact matches`);
        // Don't show matches when there are multiple flagged students without specific similarity data
        crossStudentMatches = [];
        maxCrossStudentSimilarity = 0;
      } else {
        console.log('Student flagged but no matching similarity levels found - likely self-similarity or document reuse');
        crossStudentMatches = [];
        maxCrossStudentSimilarity = 0;
      }
    }
    // Method 4: No evidence of cross-student plagiarism
    else {
      console.log('No cross-student plagiarism evidence found');
      crossStudentMatches = [];
      maxCrossStudentSimilarity = 0;
    }
    
    const matchedWith = crossStudentMatches.map(m => m.studentName).join(', ');
    
    console.log('Cross-student matches found:', crossStudentMatches);
    console.log('Max cross-student similarity:', maxCrossStudentSimilarity);
    console.log('Matched with:', matchedWith);
    
    return {
      maxSimilarity: maxCrossStudentSimilarity,
      matchesFound: crossStudentMatches.length,
      flagged: maxCrossStudentSimilarity > 0.8,
      matches: crossStudentMatches,
      matchedWith: matchedWith
    };
  };

  // Render plagiarism alert badge
  const renderPlagiarismAlert = (submission) => {
    const similarity = getHandwritingSimilarity(submission);
    
    console.log('renderPlagiarismAlert called for:', submission.studentId?.name || submission.student);
    console.log('Similarity data:', similarity);
    
    if (!similarity) {
      console.log('No similarity data found');
      return null;
    }
    
    if (similarity.flagged && similarity.maxSimilarity > 0.8) {
      console.log('Rendering HIGH RISK badge');
      return (
        <div className="flex flex-col gap-1 mt-2">
          <Badge variant="destructive" className="flex items-center gap-1">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            Plagiarism Detected: {Math.round(similarity.maxSimilarity * 100)}%
          </Badge>
          {similarity.matchedWith && (
            <span className="text-xs text-red-600">
              Matched with: {similarity.matchedWith}
            </span>
          )}
        </div>
      );
    } else if (similarity.maxSimilarity > 0.5) {
      console.log('Rendering MEDIUM RISK badge');
      return (
        <div className="flex flex-col gap-1 mt-2">
          <Badge variant="warning" className="flex items-center gap-1">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            Similarity: {Math.round(similarity.maxSimilarity * 100)}%
          </Badge>
          {similarity.matchedWith && (
            <span className="text-xs text-yellow-600">
              Similar to: {similarity.matchedWith}
            </span>
          )}
        </div>
      );
    } else if (similarity.maxSimilarity === 0) {
      console.log('Rendering UNIQUE WORK badge');
      return (
        <div className="flex items-center gap-2 mt-2">
          <Badge variant="success" className="flex items-center gap-1">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            Unique Work
          </Badge>
        </div>
      );
    }
    
    console.log('No badge rendered - similarity:', similarity.maxSimilarity);
    return null;
  };

  const downloadFile = async (submission) => {
    if (!submission.filePath) return;
    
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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          Assignment not found
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <button 
        onClick={() => navigate('/dashboard')} 
        className="btn btn-secondary mb-6"
      >
        ← Back to Dashboard
      </button>

      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <h2 className="text-3xl font-bold text-gray-800 mb-4">Submissions for: {assignment.title}</h2>
        <p className="text-gray-600 mb-2">
          <strong className="text-gray-800">Due:</strong> {new Date(assignment.dueAt).toLocaleString()}
        </p>
        <p className="text-gray-600">
          <strong className="text-gray-800">Total Submissions:</strong> {submissions.length} / {assignment.studentIds?.length || 0} students
        </p>
        
        {/* Tab Navigation */}
        <div className="mt-6 border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('submissions')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'submissions'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              📝 Submissions ({submissions.length})
            </button>
            <button
              onClick={() => setActiveTab('ai-detection')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'ai-detection'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              🤖 AI Detection Report
            </button>
            <button
              onClick={() => navigate(`/assignment/${id}/grading`)}
              className="py-2 px-1 border-b-2 font-medium text-sm border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            >
              📊 Bulk Grading
            </button>
          </nav>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'submissions' && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="text-2xl font-bold text-gray-800 mb-4">Student Submissions</h3>
          {submissions.length === 0 ? (
            <p className="text-gray-600">No submissions yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full bg-white">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Submitted At</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">File</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">AI Detection</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Grade</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {submissions.map(submission => (
                    <tr key={submission._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {submission.studentId?.name || 'Unknown Student'}
                        <br />
                        <span className="text-xs text-gray-500">{submission.studentId?.email}</span>
                        {renderPlagiarismAlert(submission)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{new Date(submission.submittedAt).toLocaleString()}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {submission.fileName ? (
                          <div className="flex space-x-1">
                            <button 
                              onClick={() => setViewingDocument(submission)}
                              className="bg-green-600 hover:bg-green-700 text-white px-2 py-1 rounded text-xs font-medium transition duration-200"
                            >
                              <svg className="h-3 w-3 mr-1 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                              </svg>
                              View
                            </button>
                            <button 
                              onClick={() => downloadFile(submission)}
                              className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded text-xs font-medium transition duration-200"
                            >
                              <svg className="h-3 w-3 mr-1 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                              </svg>
                              Download
                            </button>
                          </div>
                        ) : (
                          'Text only'
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {submission.aiPercentage !== null && submission.aiPercentage !== undefined ? (
                          <div className="flex flex-col space-y-1">
                            <AIDetectionBadge
                              aiPercentage={submission.aiPercentage}
                              aiConfidence={submission.aiConfidence}
                              category={submission.aiMetadata?.category}
                              riskLevel={submission.aiMetadata?.riskLevel}
                              size="sm"
                            />
                            {submission.aiPercentage > 70 && (
                              <Badge variant="destructive" className="text-xs">
                                ⚠ AI-Assisted
                              </Badge>
                            )}
                          </div>
                        ) : (
                          <Badge variant="secondary" className="text-xs">
                            Not Analyzed
                          </Badge>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          submission.status === 'submitted' ? 'bg-blue-100 text-blue-800' :
                          submission.status === 'graded' ? 'bg-green-100 text-green-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {submission.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{submission.grade ? `${submission.grade}/100` : '-'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <div className="flex space-x-2">
                          <button 
                            onClick={() => openGradeModal(submission)}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-xs font-medium transition duration-200"
                          >
                            Grade
                          </button>
                          {submission.contentText && (
                            <button 
                              onClick={() => setViewingText(submission)}
                              className="bg-gray-600 hover:bg-gray-700 text-white px-3 py-1 rounded text-xs font-medium transition duration-200"
                            >
                              View Text
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* AI Detection Dashboard Tab */}
      {activeTab === 'ai-detection' && (
        <AIDetectionDashboard
          assignmentId={id}
          assignmentTitle={assignment?.title}
        />
      )}

      {/* Grading Modal */}
      {gradingSubmission && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-lg w-full max-h-screen overflow-auto m-4">
            <h3 className="text-xl font-bold text-gray-800 mb-4">Grade Submission</h3>
            
            {gradingSubmission.contentText && (
              <div className="mb-4">
                <strong className="text-gray-800">Student Text:</strong>
                <p className="bg-gray-50 p-3 rounded-lg mt-2 text-gray-700">
                  {gradingSubmission.contentText}
                </p>
              </div>
            )}

            <form onSubmit={handleGradeSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Grade (0-100)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  value={gradeForm.grade}
                  onChange={(e) => setGradeForm({...gradeForm, grade: e.target.value})}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Feedback</label>
                <textarea
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  rows="4"
                  value={gradeForm.feedback}
                  onChange={(e) => setGradeForm({...gradeForm, feedback: e.target.value})}
                  placeholder="Provide feedback to the student..."
                />
              </div>

              <div className="flex space-x-3 pt-4">
                <button type="submit" className="px-6 py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 transition-colors duration-200">
                  Save Grade
                </button>
                <button type="button" onClick={closeGradeModal} className="px-6 py-2 bg-gray-600 text-white rounded-md font-medium hover:bg-gray-700 transition-colors duration-200">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Document Viewer Modal */}
      {viewingDocument && (
        <DocumentViewer
          fileUrl={`/submissions/view/${viewingDocument._id}`}
          fileName={viewingDocument.fileName}
          fileType={viewingDocument.fileName?.split('.').pop()?.toLowerCase()}
          submission={viewingDocument}
          onClose={() => setViewingDocument(null)}
        />
      )}

      {/* Text Viewing Modal */}
      {viewingText && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-2xl w-full max-h-screen overflow-auto m-4">
            <h3 className="text-xl font-bold text-gray-800 mb-4">
              Student Text Submission - {viewingText.studentId?.name || 'Unknown Student'}
            </h3>
            
            <div className="bg-gray-50 p-4 rounded-lg mb-4">
              <p className="text-gray-800 whitespace-pre-wrap">{viewingText.contentText}</p>
            </div>

            <div className="flex justify-end">
              <button 
                type="button" 
                onClick={() => setViewingText(null)} 
                className="px-6 py-2 bg-gray-600 text-white rounded-md font-medium hover:bg-gray-700 transition-colors duration-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubmissionsView;