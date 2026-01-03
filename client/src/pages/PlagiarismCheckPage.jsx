import React from 'react';
import { useParams, Link } from 'react-router-dom';
import EnhancedPlagiarismChecker from '../components/EnhancedPlagiarismChecker';

const PlagiarismCheckPage = () => {
  const { assignmentId } = useParams();

  return (
    <div className="container px-4 py-8 mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center mb-4">
          <Link 
            to="/teacher-dashboard" 
            className="flex items-center mr-4 text-blue-600 hover:text-blue-800"
          >
            <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
            </svg>
            Back to Dashboard
          </Link>
          <h1 className="text-3xl font-bold text-gray-900">
            Plagiarism Detection & OCR Analysis
          </h1>
        </div>
        

      </div>

      {/* Main Plagiarism Checker Component */}
      <EnhancedPlagiarismChecker assignmentId={assignmentId} />

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-3 mt-6">
        <Link 
          to={`/assignment/${assignmentId}/submissions`}
          className="px-4 py-2 text-white bg-gray-600 rounded-lg hover:bg-gray-700"
        >
          📄 View All Submissions
        </Link>
        <Link 
          to="/teacher-dashboard"
          className="px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700"
        >
          🏠 Back to Dashboard
        </Link>
      </div>
    </div>
  );
};

export default PlagiarismCheckPage;