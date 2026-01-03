/**
 * AI Detection Routes
 * 
 * Defines API endpoints for AI-generated content detection functionality.
 * 
 * Routes:
 * - POST /api/ai-detection/check - Analyze single file for AI content
 * - GET /api/ai-detection/report/:assignmentId - Get assignment AI report
 * - POST /api/ai-detection/batch - Batch analyze multiple submissions
 */

import express from 'express';
import multer from 'multer';
import path from 'path';
import { auth } from '../middleware/auth.js';
import {
  checkAIContent,
  getAssignmentAIReport,
  batchAnalyzeSubmissions,
  reanalyzeAssignment
} from '../controllers/aiDetection.controller.js';

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/ai-analysis/');
  },
  filename: (req, file, cb) => {
    // Generate unique filename with timestamp
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const extension = path.extname(file.originalname);
    cb(null, `ai-analysis-${uniqueSuffix}${extension}`);
  }
});

// File filter for supported formats
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = [
    // PDF files
    'application/pdf',
    // Images
    'image/jpeg',
    'image/jpg', 
    'image/png',
    'image/bmp',
    'image/tiff',
    'image/webp',
    // Text files
    'text/plain',
    'text/markdown'
  ];

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Unsupported file type: ${file.mimetype}. Supported formats: PDF, images (JPG, PNG, etc.), and text files.`), false);
  }
};

// Multer configuration
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
    files: 1 // Single file only
  }
});

/**
 * @route   POST /api/ai-detection/check
 * @desc    Analyze a single file for AI-generated content
 * @access  Protected (teachers and students)
 * @body    multipart/form-data:
 *          - file: File to analyze (required)
 *          - assignmentId: Assignment ID (optional)
 *          - submissionId: Submission ID to update (optional)
 * 
 * @example
 * curl -X POST http://localhost:5000/api/ai-detection/check \
 *   -H "Authorization: Bearer your-jwt-token" \
 *   -F "file=@essay.pdf" \
 *   -F "assignmentId=507f1f77bcf86cd799439011" \
 *   -F "submissionId=507f1f77bcf86cd799439012"
 */
router.post('/check', auth(), upload.single('file'), checkAIContent);

/**
 * @route   GET /api/ai-detection/report/:assignmentId
 * @desc    Get AI detection report for an entire assignment
 * @access  Protected (teachers only)
 * @params  assignmentId - Assignment ID
 * @query   threshold - AI percentage threshold for flagging (default: 70)
 *          includeDetails - Include detailed analysis data (default: false)
 * 
 * @example
 * curl -X GET "http://localhost:5000/api/ai-detection/report/507f1f77bcf86cd799439011?threshold=80&includeDetails=true" \
 *   -H "Authorization: Bearer your-jwt-token"
 */
router.get('/report/:assignmentId', (req, res, next) => {
  console.log('🚀 AI detection report route hit');
  console.log('🚀 Params:', req.params);
  console.log('🚀 Headers:', req.headers.authorization ? 'Auth header present' : 'No auth header');
  next();
}, auth(), async (req, res, next) => {
  console.log('🚀 After auth middleware, user:', req.user?.email || 'No user');
  // Check if user is a teacher
  if (req.user.role !== 'teacher') {
    console.log('🚀 Access denied - not a teacher');
    return res.status(403).json({
      success: false,
      error: 'Access denied. Only teachers can view AI detection reports.'
    });
  }
  console.log('🚀 Teacher access approved, calling controller');
  next();
}, getAssignmentAIReport);

/**
 * @route   POST /api/ai-detection/batch
 * @desc    Batch analyze multiple submissions for AI content
 * @access  Protected (teachers only)
 * @body    {
 *            assignmentId: "507f1f77bcf86cd799439011",
 *            submissionIds: ["507f1f77bcf86cd799439012", "507f1f77bcf86cd799439013"]
 *          }
 * 
 * @example
 * curl -X POST http://localhost:5000/api/ai-detection/batch \
 *   -H "Authorization: Bearer your-jwt-token" \
 *   -H "Content-Type: application/json" \
 *   -d '{"assignmentId":"507f1f77bcf86cd799439011","submissionIds":["507f1f77bcf86cd799439012"]}'
 */
router.post('/batch', auth(), async (req, res, next) => {
  // Check if user is a teacher
  if (req.user.role !== 'teacher') {
    return res.status(403).json({
      success: false,
      error: 'Access denied. Only teachers can perform batch AI analysis.'
    });
  }
  next();
}, batchAnalyzeSubmissions);

/**
 * @route   POST /api/ai-detection/reanalyze/:assignmentId
 * @desc    Re-analyze all submissions for an assignment (teacher-only)
 * @access  Protected (teachers only)
 * @body    { onlyMissing?: boolean }
 */
router.post('/reanalyze/:assignmentId', auth(), async (req, res, next) => {
  if (req.user.role !== 'teacher') {
    return res.status(403).json({
      success: false,
      error: 'Access denied. Only teachers can re-analyze assignments.'
    });
  }
  next();
}, reanalyzeAssignment);

/**
 * @route   GET /api/ai-detection/status
 * @desc    Get AI detection service status and configuration
 * @access  Protected
 */
router.get('/status', auth(), async (req, res) => {
  try {
    const supportedFormats = [
      'PDF (.pdf)',
      'Images (.jpg, .jpeg, .png, .bmp, .tiff, .webp)',
      'Text files (.txt, .md)'
    ];

    const configuration = {
      modelName: 'roberta-base-openai-detector',
      maxFileSize: '50MB',
      supportedFormats,
      flaggingThreshold: '70%',
      riskLevels: {
        low: '0-25%',
        medium: '26-70%',
        high: '71-100%'
      }
    };

    res.json({
      success: true,
      data: {
        serviceAvailable: true,
        configuration,
        version: '1.0.0',
        lastUpdated: new Date().toISOString()
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get AI detection status',
      details: error.message
    });
  }
});

// Error handling middleware for multer
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error: 'File too large. Maximum size is 50MB.'
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        error: 'Too many files. Only one file allowed per request.'
      });
    }
  }
  
  if (error.message.includes('Unsupported file type')) {
    return res.status(400).json({
      success: false,
      error: error.message
    });
  }

  // Pass other errors to global error handler
  next(error);
});

export default router;