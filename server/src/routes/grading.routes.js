/**
 * Grading Routes
 * 
 * Defines API endpoints for bulk grading and feedback functionality.
 * Allows teachers to efficiently grade multiple submissions from one interface.
 */

import express from 'express';
import { auth } from '../middleware/auth.js';
import {
  getSubmissionsForGrading,
  bulkUpdateGrades,
  getGradingSummary,
  autoSaveGrade
} from '../controllers/grading.controller.js';

const router = express.Router();

/**
 * @route   GET /api/grading/:assignmentId
 * @desc    Get all submissions for bulk grading interface
 * @access  Protected (teachers only)
 * @params  assignmentId - Assignment ID
 * 
 * @example
 * curl -X GET "http://localhost:5000/api/grading/507f1f77bcf86cd799439011" \
 *   -H "Authorization: Bearer your-jwt-token"
 */
router.get('/:assignmentId', auth(), async (req, res, next) => {
  // Check if user is a teacher
  if (req.user.role !== 'teacher') {
    return res.status(403).json({
      success: false,
      error: 'Access denied. Only teachers can access grading interface.'
    });
  }
  next();
}, getSubmissionsForGrading);

/**
 * @route   PATCH /api/grading/update
 * @desc    Bulk update grades and feedback for multiple submissions
 * @access  Protected (teachers only)
 * @body    {
 *            assignmentId: "507f1f77bcf86cd799439011",
 *            grades: [
 *              { studentId: "507f1f77bcf86cd799439012", marks: 85, feedback: "Great work!" },
 *              { studentId: "507f1f77bcf86cd799439013", marks: 78, feedback: "Good effort" }
 *            ]
 *          }
 * 
 * @example
 * curl -X PATCH http://localhost:5000/api/grading/update \
 *   -H "Authorization: Bearer your-jwt-token" \
 *   -H "Content-Type: application/json" \
 *   -d '{"assignmentId":"507f1f77bcf86cd799439011","grades":[{"studentId":"507f1f77bcf86cd799439012","marks":85,"feedback":"Great work!"}]}'
 */
router.patch('/update', auth(), async (req, res, next) => {
  // Check if user is a teacher
  if (req.user.role !== 'teacher') {
    return res.status(403).json({
      success: false,
      error: 'Access denied. Only teachers can update grades.'
    });
  }
  next();
}, bulkUpdateGrades);

/**
 * @route   GET /api/grading/summary/:assignmentId
 * @desc    Get grading summary and analytics for an assignment
 * @access  Protected (teachers only)
 * @params  assignmentId - Assignment ID
 * 
 * @example
 * curl -X GET "http://localhost:5000/api/grading/summary/507f1f77bcf86cd799439011" \
 *   -H "Authorization: Bearer your-jwt-token"
 */
router.get('/summary/:assignmentId', auth(), async (req, res, next) => {
  // Check if user is a teacher
  if (req.user.role !== 'teacher') {
    return res.status(403).json({
      success: false,
      error: 'Access denied. Only teachers can view grading summary.'
    });
  }
  next();
}, getGradingSummary);

/**
 * @route   PATCH /api/grading/autosave
 * @desc    Auto-save single grade update (for real-time saving)
 * @access  Protected (teachers only)
 * @body    {
 *            assignmentId: "507f1f77bcf86cd799439011",
 *            studentId: "507f1f77bcf86cd799439012",
 *            marks: 85,
 *            feedback: "Great work!"
 *          }
 * 
 * @example
 * curl -X PATCH http://localhost:5000/api/grading/autosave \
 *   -H "Authorization: Bearer your-jwt-token" \
 *   -H "Content-Type: application/json" \
 *   -d '{"assignmentId":"507f1f77bcf86cd799439011","studentId":"507f1f77bcf86cd799439012","marks":85}'
 */
router.patch('/autosave', auth(), async (req, res, next) => {
  // Check if user is a teacher
  if (req.user.role !== 'teacher') {
    return res.status(403).json({
      success: false,
      error: 'Access denied. Only teachers can save grades.'
    });
  }
  next();
}, autoSaveGrade);

/**
 * @route   GET /api/grading/status
 * @desc    Get grading system status and configuration
 * @access  Protected
 */
router.get('/status', auth(), async (req, res) => {
  try {
    const features = [
      'Bulk grading interface',
      'Auto-save functionality',
      'Grade analytics',
      'AI detection integration',
      'Handwriting analysis integration',
      'Export capabilities'
    ];

    const configuration = {
      maxMarksDefault: 100,
      autoSaveDelay: '2 seconds',
      supportedFileTypes: ['PDF', 'Images', 'Text files'],
      gradingLevels: {
        excellent: '90-100',
        good: '80-89',
        satisfactory: '70-79',
        needsImprovement: '60-69',
        failing: '0-59'
      }
    };

    res.json({
      success: true,
      data: {
        serviceAvailable: true,
        features,
        configuration,
        version: '1.0.0',
        lastUpdated: new Date().toISOString()
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get grading system status',
      details: error.message
    });
  }
});

export default router;