/**
 * Handwriting Analysis API Routes
 * Provides endpoints for feature extraction, similarity checking, and reporting
 */

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { HandwritingSubmission, HandwritingMatch, HandwritingConfig } = require('./models');
const HandwritingExtractor = require('./extractor');
const SimilarityComparison = require('./similarity');
const logger = require('../utils/logger');
const auth = require('../middleware/auth');

const router = express.Router();

// Initialize services
const extractor = new HandwritingExtractor();
const similarity = new SimilarityComparison();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(process.cwd(), 'uploads', 'assignments', req.body.assignmentId || 'temp');
    await fs.mkdir(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const extension = path.extname(file.originalname);
    cb(null, `${timestamp}_${file.originalname}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 10 // Max 10 files per request
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.jpg', '.jpeg', '.png', '.pdf', '.bmp', '.tiff'];
    const extension = path.extname(file.originalname).toLowerCase();
    
    if (allowedTypes.includes(extension)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${extension} not allowed. Allowed types: ${allowedTypes.join(', ')}`));
    }
  }
});

/**
 * POST /api/handwriting/extract
 * Extract handwriting features from uploaded files
 */
router.post('/extract', auth, upload.array('files', 10), async (req, res) => {
  try {
    const { submissionId, studentId, assignmentId } = req.body;
    
    // Validate required fields
    if (!submissionId || !studentId || !assignmentId) {
      return res.status(400).json({
        ok: false,
        error: 'submissionId, studentId, and assignmentId are required'
      });
    }
    
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        ok: false,
        error: 'No files uploaded'
      });
    }
    
    logger.info(`Starting handwriting extraction for submission ${submissionId}`);
    
    // Initialize extractor if needed
    await extractor.initialize();
    
    // Extract features from all uploaded files
    const imagePaths = req.files.map(file => file.path);
    const extractionOptions = {
      submissionId,
      assignmentId
    };
    
    const extractionResults = await extractor.batchExtractFeatures(imagePaths, extractionOptions);
    
    // Process results and prepare database documents
    const pages = [];
    const failedPages = [];
    
    extractionResults.forEach((result, index) => {
      if (result.success) {
        pages.push({
          pageNo: result.pageNo,
          imagePath: result.imagePath,
          processedImagePath: result.processedImagePath,
          embedding: result.embedding,
          embeddingDimension: result.embeddingDimension,
          extractionMetadata: result.metadata
        });
      } else {
        failedPages.push({
          pageNo: result.pageNo,
          error: result.error,
          reason: result.reason || 'extraction_failed'
        });
      }
    });
    
    // Save to database
    const handwritingSubmission = new HandwritingSubmission({
      submissionId,
      studentId,
      assignmentId,
      pages,
      handwritingAnalysis: {
        totalPages: extractionResults.length,
        successfulPages: pages.length,
        failedPages,
        processingStatus: 'completed',
        lastAnalyzed: new Date()
      }
    });
    
    await handwritingSubmission.save();
    
    // Clean up original uploaded files (keep processed ones)
    await Promise.all(req.files.map(async (file) => {
      try {
        await fs.unlink(file.path);
      } catch (error) {
        logger.warn(`Failed to cleanup uploaded file ${file.path}: ${error.message}`);
      }
    }));
    
    logger.info(`Handwriting extraction completed for submission ${submissionId}: ${pages.length}/${extractionResults.length} pages successful`);
    
    res.json({
      ok: true,
      submissionId,
      pageCount: pages.length,
      totalPages: extractionResults.length,
      failedPages: failedPages.length,
      extractionResults: extractionResults.map(result => ({
        pageNo: result.pageNo,
        success: result.success,
        error: result.success ? undefined : result.error
      }))
    });
    
  } catch (error) {
    logger.error('Handwriting extraction failed:', error);
    
    // Cleanup uploaded files on error
    if (req.files) {
      await Promise.all(req.files.map(async (file) => {
        try {
          await fs.unlink(file.path);
        } catch (cleanupError) {
          logger.warn(`Failed to cleanup file on error: ${cleanupError.message}`);
        }
      }));
    }
    
    res.status(500).json({
      ok: false,
      error: 'Feature extraction failed',
      details: error.message
    });
  }
});

/**
 * POST /api/handwriting/check
 * Check submission for handwriting similarity against other submissions
 */
router.post('/check', auth, async (req, res) => {
  try {
    const { submissionId, assignmentId } = req.body;
    
    if (!submissionId) {
      return res.status(400).json({
        ok: false,
        error: 'submissionId is required'
      });
    }
    
    logger.info(`Starting similarity check for submission ${submissionId}`);
    
    // Get the target submission
    const targetSubmission = await HandwritingSubmission.findOne({
      submissionId,
      'handwritingAnalysis.processingStatus': 'completed'
    });
    
    if (!targetSubmission) {
      return res.status(404).json({
        ok: false,
        error: 'Submission not found or not processed'
      });
    }
    
    // Get assignment configuration for thresholds
    const config = await HandwritingConfig.findOne({ 
      assignmentId: assignmentId || targetSubmission.assignmentId 
    });
    
    if (config) {
      similarity.updateConfig(config.thresholds);
    }
    
    // Get all other submissions for the same assignment
    const candidateSubmissions = await HandwritingSubmission.find({
      assignmentId: targetSubmission.assignmentId,
      submissionId: { $ne: submissionId },
      'handwritingAnalysis.processingStatus': 'completed',
      'handwritingAnalysis.successfulPages': { $gt: 0 }
    });
    
    if (candidateSubmissions.length === 0) {
      logger.info(`No other submissions found for assignment ${targetSubmission.assignmentId}`);
      return res.json({
        ok: true,
        submissionId,
        matches: [],
        totalComparisons: 0,
        message: 'No other submissions to compare against'
      });
    }
    
    // Perform batch similarity comparison
    const comparisonResults = await similarity.batchCompareSubmissions(
      targetSubmission, 
      candidateSubmissions,
      { 
        batchSize: 5,
        assignmentId: targetSubmission.assignmentId 
      }
    );
    
    // Filter results to only include flagged or review-needed matches
    const significantMatches = comparisonResults.filter(result => 
      result.status === 'flagged' || result.status === 'review_needed'
    );
    
    // Save match results to database
    if (significantMatches.length > 0) {
      const handwritingMatch = new HandwritingMatch({
        assignmentId: targetSubmission.assignmentId,
        studentId: targetSubmission.studentId,
        submissionId: targetSubmission.submissionId,
        matches: significantMatches,
        analysis: {
          totalComparisons: comparisonResults.length,
          highestSimilarity: Math.max(...comparisonResults.map(r => r.averageSimilarity)),
          flaggedCount: significantMatches.filter(m => m.status === 'flagged').length,
          reviewStatus: 'pending'
        }
      });
      
      await handwritingMatch.save();
    }
    
    logger.info(`Similarity check completed for submission ${submissionId}: ${significantMatches.length} matches found`);
    
    res.json({
      ok: true,
      submissionId,
      matches: significantMatches,
      totalComparisons: comparisonResults.length,
      flaggedCount: significantMatches.filter(m => m.status === 'flagged').length,
      reviewNeededCount: significantMatches.filter(m => m.status === 'review_needed').length
    });
    
  } catch (error) {
    logger.error('Similarity check failed:', error);
    res.status(500).json({
      ok: false,
      error: 'Similarity check failed',
      details: error.message
    });
  }
});

/**
 * GET /api/handwriting/report/:assignmentId
 * Get handwriting analysis report for an assignment
 */
router.get('/report/:assignmentId', auth, async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const { includeDetails = false, status = 'all' } = req.query;
    
    logger.info(`Generating handwriting report for assignment ${assignmentId}`);
    
    // Build query based on status filter
    let matchQuery = { assignmentId };
    if (status !== 'all') {
      if (status === 'flagged') {
        matchQuery['matches.status'] = 'flagged';
      } else if (status === 'review_needed') {
        matchQuery['matches.status'] = 'review_needed';
      } else if (status === 'pending') {
        matchQuery['analysis.reviewStatus'] = 'pending';
      }
    }
    
    // Get all handwriting matches for the assignment
    const matches = await HandwritingMatch.find(matchQuery)
      .populate('student', 'name email')
      .populate('assignment', 'title')
      .populate('matches.matchedStudentId', 'name email')
      .sort({ 'analysis.highestSimilarity': -1, createdAt: -1 });
    
    // Get submission statistics
    const submissionStats = await HandwritingSubmission.aggregate([
      { $match: { assignmentId: assignmentId } },
      {
        $group: {
          _id: null,
          totalSubmissions: { $sum: 1 },
          processedSubmissions: {
            $sum: {
              $cond: [
                { $eq: ['$handwritingAnalysis.processingStatus', 'completed'] },
                1,
                0
              ]
            }
          },
          totalPages: { $sum: '$handwritingAnalysis.totalPages' },
          successfulPages: { $sum: '$handwritingAnalysis.successfulPages' }
        }
      }
    ]);
    
    // Get assignment configuration
    const config = await HandwritingConfig.findOne({ assignmentId });
    
    // Prepare detailed results if requested
    let flaggedSubmissions = [];
    if (includeDetails === 'true') {
      flaggedSubmissions = matches.map(match => ({
        studentId: match.studentId,
        studentName: match.student?.name,
        studentEmail: match.student?.email,
        submissionId: match.submissionId,
        submissionDate: match.createdAt,
        highestSimilarity: match.analysis.highestSimilarity,
        flaggedMatches: match.matches.filter(m => m.status === 'flagged').length,
        reviewNeededMatches: match.matches.filter(m => m.status === 'review_needed').length,
        totalMatches: match.matches.length,
        reviewStatus: match.analysis.reviewStatus,
        reviewedBy: match.analysis.reviewedBy,
        reviewedAt: match.analysis.reviewedAt,
        matches: match.matches.map(m => ({
          matchedStudentId: m.matchedStudentId,
          matchedStudentName: m.matchedStudentId?.name,
          averageSimilarity: m.averageSimilarity,
          pageMatches: m.pageMatches,
          status: m.status,
          confidence: m.confidence
        }))
      }));
    }
    
    const report = {
      assignmentId,
      assignmentTitle: matches[0]?.assignment?.title,
      statistics: {
        totalSubmissions: submissionStats[0]?.totalSubmissions || 0,
        processedSubmissions: submissionStats[0]?.processedSubmissions || 0,
        totalPages: submissionStats[0]?.totalPages || 0,
        successfulPages: submissionStats[0]?.successfulPages || 0,
        flaggedSubmissions: matches.filter(m => 
          m.matches.some(match => match.status === 'flagged')
        ).length,
        reviewNeededSubmissions: matches.filter(m => 
          m.matches.some(match => match.status === 'review_needed')
        ).length,
        totalMatches: matches.reduce((sum, m) => sum + m.matches.length, 0)
      },
      configuration: config ? {
        enabled: config.enabled,
        thresholds: config.thresholds,
        processingOptions: config.processingOptions
      } : null,
      summary: matches.map(match => ({
        studentId: match.studentId,
        studentName: match.student?.name,
        submissionId: match.submissionId,
        highestSimilarity: match.analysis.highestSimilarity,
        flaggedCount: match.matches.filter(m => m.status === 'flagged').length,
        reviewNeededCount: match.matches.filter(m => m.status === 'review_needed').length,
        reviewStatus: match.analysis.reviewStatus,
        lastChecked: match.updatedAt
      })),
      ...(includeDetails === 'true' && { flaggedSubmissions })
    };
    
    logger.info(`Report generated for assignment ${assignmentId}: ${report.statistics.flaggedSubmissions} flagged submissions`);
    
    res.json(report);
    
  } catch (error) {
    logger.error('Report generation failed:', error);
    res.status(500).json({
      error: 'Report generation failed',
      details: error.message
    });
  }
});

/**
 * PUT /api/handwriting/config/:assignmentId
 * Update handwriting analysis configuration for an assignment
 */
router.put('/config/:assignmentId', auth, async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const { enabled, thresholds, processingOptions, notifications } = req.body;
    
    const config = await HandwritingConfig.findOneAndUpdate(
      { assignmentId },
      {
        assignmentId,
        enabled,
        thresholds,
        processingOptions,
        notifications
      },
      { upsert: true, new: true, runValidators: true }
    );
    
    logger.info(`Configuration updated for assignment ${assignmentId}`);
    
    res.json({
      ok: true,
      config
    });
    
  } catch (error) {
    logger.error('Configuration update failed:', error);
    res.status(500).json({
      error: 'Configuration update failed',
      details: error.message
    });
  }
});

/**
 * GET /api/handwriting/health
 * Health check endpoint
 */
router.get('/health', async (req, res) => {
  try {
    const extractorHealth = await extractor.healthCheck();
    
    res.json({
      status: 'healthy',
      services: {
        extractor: extractorHealth,
        similarity: { status: 'ready', config: similarity.getConfig() },
        database: 'connected'
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      error: error.message
    });
  }
});

module.exports = router;