/**
 * Handwriting Analysis Routes
 * 
 * API routes for handwriting style detection and similarity analysis
 */

import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import {
  analyzeSubmissionHandwriting,
  checkHandwritingSimilarity,
  batchAnalyzeAssignment,
  getAnalysisStatus,
  getAssignmentAnalysisSummary,
  deleteAnalysis,
  validateAnalyzeSubmission,
  validateCheckSimilarity,
  validateBatchAnalysis
} from '../controllers/handwriting.controller.js';

const router = Router();

/**
 * @route   POST /api/handwriting/analyze/:submissionId
 * @desc    Analyze handwriting features for a specific submission
 * @access  Teacher (for any submission) or Student (for own submission)
 */
router.post(
  '/analyze/:submissionId',
  auth(['teacher', 'student']),
  validateAnalyzeSubmission,
  analyzeSubmissionHandwriting
);

/**
 * @route   GET /api/handwriting/check-similarity/:assignmentId
 * @desc    Check handwriting similarity for all submissions in an assignment
 * @access  Teacher only
 * @params  threshold (optional query param) - similarity threshold (0-1)
 */
router.get(
  '/check-similarity/:assignmentId',
  auth(['teacher']),
  validateCheckSimilarity,
  checkHandwritingSimilarity
);

/**
 * @route   POST /api/handwriting/batch-analyze/:assignmentId
 * @desc    Perform batch handwriting analysis for all submissions in an assignment
 * @access  Teacher only
 */
router.post(
  '/batch-analyze/:assignmentId',
  auth(['teacher']),
  validateBatchAnalysis,
  batchAnalyzeAssignment
);

/**
 * @route   GET /api/handwriting/status/:submissionId
 * @desc    Get handwriting analysis status for a submission
 * @access  Teacher (for any submission) or Student (for own submission)
 */
router.get(
  '/status/:submissionId',
  auth(['teacher', 'student']),
  getAnalysisStatus
);

/**
 * @route   GET /api/handwriting/assignment-summary/:assignmentId
 * @desc    Get handwriting analysis summary for an assignment
 * @access  Teacher only
 */
router.get(
  '/assignment-summary/:assignmentId',
  auth(['teacher']),
  getAssignmentAnalysisSummary
);

/**
 * @route   DELETE /api/handwriting/analysis/:submissionId
 * @desc    Delete handwriting analysis for a submission
 * @access  Teacher only
 */
router.delete(
  '/analysis/:submissionId',
  auth(['teacher']),
  deleteAnalysis
);

export default router;