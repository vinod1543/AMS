/**
 * AI Detection Controller
 * 
 * Handles API requests for AI-generated content detection.
 * Provides endpoints for single file analysis and assignment-wide reporting.
 */

import aiDetectionService from '../services/aiDetectionService.js';
import textExtractionService from '../utils/textExtraction.js';
import Submission from '../models/Submission.js';
import Assignment from '../models/Assignment.js';
import path from 'path';
import fs from 'fs/promises';

/**
 * Analyze a single file for AI-generated content
 * 
 * POST /api/ai-detection/check
 * 
 * Body (multipart/form-data):
 * - file: File to analyze
 * - assignmentId: (optional) Assignment ID if this is for a submission
 * - submissionId: (optional) Submission ID to update with results
 * 
 * Response:
 * {
 *   success: true,
 *   data: {
 *     aiPercentage: 85.2,
 *     confidence: 0.92,
 *     category: "likely_ai",
 *     riskLevel: "high",
 *     analysis: {
 *       textLength: 1523,
 *       wordCount: 245,
 *       extractionMethod: "pdf",
 *       modelUsed: "roberta-base-openai-detector"
 *     },
 *     flagged: true,
 *     analyzedAt: "2025-10-26T10:30:45.123Z"
 *   }
 * }
 */
export const checkAIContent = async (req, res) => {
  try {
    // Validate file upload
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file provided for analysis'
      });
    }

    const { assignmentId, submissionId } = req.body;
    const filePath = req.file.path;
    const fileName = req.file.originalname;

    console.log(`🔍 Starting AI analysis for file: ${fileName}`);

    // Check if file format is supported
    if (!textExtractionService.constructor.isSupportedFormat(fileName)) {
      // Clean up uploaded file
      await fs.unlink(filePath).catch(console.error);
      
      return res.status(400).json({
        success: false,
        error: `Unsupported file format. Supported formats: PDF, images (JPG, PNG, etc.), and text files.`,
        supportedFormats: ['pdf', 'jpg', 'jpeg', 'png', 'bmp', 'tiff', 'webp', 'txt', 'md']
      });
    }

    try {
      // Step 1: Extract text from file
      console.log('📄 Extracting text content...');
      const textData = await textExtractionService.extractText(filePath, fileName);
      
      if (!textData.text || textData.text.trim().length === 0) {
        await fs.unlink(filePath).catch(console.error);
        
        return res.status(400).json({
          success: false,
          error: 'No text content could be extracted from the file',
          extractionInfo: {
            method: textData.extractionMethod,
            confidence: textData.confidence
          }
        });
      }

      // Step 2: Analyze text for AI content
      console.log('🤖 Analyzing content with AI model...');
      const aiAnalysis = await aiDetectionService.analyzeText(textData.text);
      
      // Step 3: Combine results
      const analysisResult = {
        aiPercentage: aiAnalysis.aiPercentage,
        confidence: aiAnalysis.confidence,
        category: aiAnalysis.category,
        riskLevel: aiAnalysis.riskLevel,
        analysis: {
          textLength: textData.charCount,
          wordCount: textData.wordCount,
          extractionMethod: textData.extractionMethod,
          extractionConfidence: textData.confidence,
          modelUsed: aiAnalysis.modelUsed,
          pages: textData.pages || null
        },
        flagged: aiAnalysis.aiPercentage > 70,
        analyzedAt: new Date().toISOString(),
        fileInfo: {
          originalName: fileName,
          size: req.file.size,
          mimeType: req.file.mimetype
        }
      };

      // Step 4: Update submission if provided
      if (submissionId) {
        try {
          const submission = await Submission.findById(submissionId);
          if (submission) {
            submission.aiPercentage = aiAnalysis.aiPercentage;
            submission.aiConfidence = aiAnalysis.confidence;
            submission.aiAnalyzedAt = new Date();
            submission.aiMetadata = {
              category: aiAnalysis.category,
              riskLevel: aiAnalysis.riskLevel,
              extractionMethod: textData.extractionMethod,
              wordCount: textData.wordCount,
              modelUsed: aiAnalysis.modelUsed
            };
            
            await submission.save();
            console.log(`✅ Updated submission ${submissionId} with AI analysis results`);
          }
        } catch (error) {
          console.error('⚠️ Failed to update submission:', error);
          // Don't fail the entire request if submission update fails
        }
      }

      // Clean up uploaded file
      await fs.unlink(filePath).catch(console.error);

      console.log(`✅ AI analysis complete: ${aiAnalysis.aiPercentage}% AI-generated (${aiAnalysis.category})`);

      res.json({
        success: true,
        data: analysisResult
      });

    } catch (analysisError) {
      // Clean up uploaded file on error
      await fs.unlink(filePath).catch(console.error);
      throw analysisError;
    }

  } catch (error) {
    console.error('❌ AI content analysis failed:', error);
    
    res.status(500).json({
      success: false,
      error: 'AI analysis failed',
      details: error.message
    });
  }
};

/**
 * Get AI detection report for an entire assignment
 * 
 * GET /api/ai-detection/report/:assignmentId
 * 
 * Query parameters:
 * - threshold: (optional) AI percentage threshold for flagging (default: 70)
 * - includeDetails: (optional) Include detailed analysis data (default: false)
 * 
 * Response:
 * {
 *   success: true,
 *   data: {
 *     assignmentId: "507f1f77bcf86cd799439011",
 *     assignmentTitle: "Essay Assignment 1",
 *     totalSubmissions: 25,
 *     analyzedSubmissions: 23,
 *     pendingAnalysis: 2,
 *     summary: {
 *       flaggedCount: 3,
 *       flaggedPercentage: 13.04,
 *       averageAIPercentage: 24.5,
 *       highRiskCount: 3,
 *       mediumRiskCount: 5,
 *       lowRiskCount: 15
 *     },
 *     submissions: [
 *       {
 *         submissionId: "507f1f77bcf86cd799439012",
 *         studentName: "John Doe",
 *         aiPercentage: 85.2,
 *         category: "likely_ai",
 *         riskLevel: "high",
 *         flagged: true,
 *         analyzedAt: "2025-10-26T10:30:45.123Z"
 *       }
 *     ]
 *   }
 * }
 */
export const getAssignmentAIReport = async (req, res) => {
  console.log('🔥 getAssignmentAIReport called');
  console.log('🔥 Request params:', req.params);
  console.log('🔥 Request query:', req.query);
  console.log('🔥 Request user:', req.user?.email || 'No user');
  
  try {
    const { assignmentId } = req.params;
    const { threshold = 70, includeDetails = false } = req.query;
    const flagThreshold = parseFloat(threshold);

    console.log(`📊 Generating AI detection report for assignment: ${assignmentId}`);

    // Validate assignment exists
    console.log('🔍 About to query Assignment.findById...');
    const assignment = await Assignment.findById(assignmentId);
    console.log('🔍 Assignment query completed:', assignment ? 'Found' : 'Not found');
    if (!assignment) {
      console.log(`❌ Assignment not found: ${assignmentId}`);
      return res.status(404).json({
        success: false,
        error: 'Assignment not found'
      });
    }

    console.log(`✅ Assignment found: ${assignment.title}`);

    // Get all submissions for this assignment
    console.log('🔍 About to query Submission.find...');
    const submissions = await Submission.find({ assignmentId: assignmentId })
      .populate('studentId', 'name email')
      .sort({ createdAt: -1 });
    console.log('🔍 Submissions query completed');

    console.log(`📝 Found ${submissions.length} submissions for assignment`);
    if (submissions.length > 0) {
      console.log(`📝 Sample submission:`, {
        id: submissions[0]._id,
        studentId: submissions[0].studentId,
        aiPercentage: submissions[0].aiPercentage
      });
    }

    if (submissions.length === 0) {
      return res.json({
        success: true,
        data: {
          assignmentId,
          assignmentTitle: assignment.title,
          totalSubmissions: 0,
          analyzedSubmissions: 0,
          pendingAnalysis: 0,
          summary: {
            flaggedCount: 0,
            flaggedPercentage: 0,
            averageAIPercentage: 0,
            highRiskCount: 0,
            mediumRiskCount: 0,
            lowRiskCount: 0
          },
          submissions: []
        }
      });
    }

    // Analyze submissions
    const analyzedSubmissions = submissions.filter(sub => 
      sub.aiPercentage !== undefined && sub.aiPercentage !== null
    );
    
    const pendingAnalysis = submissions.length - analyzedSubmissions.length;

    // Calculate summary statistics
    let flaggedCount = 0;
    let totalAIPercentage = 0;
    let highRiskCount = 0;
    let mediumRiskCount = 0;
    let lowRiskCount = 0;

    // Process ALL submissions (both analyzed and unanalyzed)
    const submissionData = submissions.map(submission => {
      const isAnalyzed = submission.aiPercentage !== undefined && submission.aiPercentage !== null;
      const aiPercentage = submission.aiPercentage || 0;
      const flagged = isAnalyzed && aiPercentage > flagThreshold;
      
      // Only count statistics for analyzed submissions
      if (isAnalyzed) {
        if (flagged) flaggedCount++;
        totalAIPercentage += aiPercentage;

        // Categorize risk levels
        if (aiPercentage > 70) highRiskCount++;
        else if (aiPercentage > 25) mediumRiskCount++;
        else lowRiskCount++;
      }

      const submissionInfo = {
        submissionId: submission._id,
        studentName: submission.studentId.name,
        studentEmail: submission.studentId.email,
        aiPercentage: isAnalyzed ? parseFloat(aiPercentage.toFixed(1)) : null,
        confidence: submission.aiConfidence || null,
        category: submission.aiMetadata?.category || null,
        riskLevel: submission.aiMetadata?.riskLevel || null,
        flagged,
        analyzedAt: submission.aiAnalyzedAt || null,
        submittedAt: submission.createdAt,
        isAnalyzed
      };

      // Include detailed analysis if requested
      if (includeDetails === 'true' && submission.aiMetadata) {
        submissionInfo.details = {
          extractionMethod: submission.aiMetadata.extractionMethod,
          wordCount: submission.aiMetadata.wordCount,
          modelUsed: submission.aiMetadata.modelUsed
        };
      }

      return submissionInfo;
    });

    // Sort by AI percentage (highest first)
    submissionData.sort((a, b) => b.aiPercentage - a.aiPercentage);

    const averageAIPercentage = analyzedSubmissions.length > 0 
      ? totalAIPercentage / analyzedSubmissions.length 
      : 0;

    const flaggedPercentage = submissions.length > 0 
      ? (flaggedCount / submissions.length) * 100 
      : 0;

    const reportData = {
      assignmentId,
      assignmentTitle: assignment.title,
      assignmentDueDate: assignment.dueDate,
      totalSubmissions: submissions.length,
      analyzedSubmissions: analyzedSubmissions.length,
      pendingAnalysis,
      threshold: flagThreshold,
      summary: {
        flaggedCount,
        flaggedPercentage: parseFloat(flaggedPercentage.toFixed(1)),
        averageAIPercentage: parseFloat(averageAIPercentage.toFixed(1)),
        highRiskCount,
        mediumRiskCount,
        lowRiskCount
      },
      submissions: submissionData,
      generatedAt: new Date().toISOString()
    };

    console.log(`✅ Generated AI report: ${flaggedCount}/${submissions.length} flagged submissions`);

    res.json({
      success: true,
      data: reportData
    });

  } catch (error) {
    console.error('❌ Failed to generate AI detection report:', error);
    
    res.status(500).json({
      success: false,
      error: 'Failed to generate AI detection report',
      details: error.message
    });
  }
};

/**
 * Batch analyze multiple submissions for AI content
 * 
 * POST /api/ai-detection/batch
 * 
 * Body:
 * {
 *   assignmentId: "507f1f77bcf86cd799439011",
 *   submissionIds: ["507f1f77bcf86cd799439012", "507f1f77bcf86cd799439013"]
 * }
 * 
 * Response:
 * {
 *   success: true,
 *   data: {
 *     processed: 2,
 *     failed: 0,
 *     results: [
 *       {
 *         submissionId: "507f1f77bcf86cd799439012",
 *         success: true,
 *         aiPercentage: 85.2,
 *         flagged: true
 *       }
 *     ]
 *   }
 * }
 */
export const batchAnalyzeSubmissions = async (req, res) => {
  console.log('🔄 batchAnalyzeSubmissions called');
  console.log('🔄 Request body:', req.body);
  
  try {
    const { assignmentId, submissionIds } = req.body;

    if (!assignmentId || !Array.isArray(submissionIds) || submissionIds.length === 0) {
      console.log('❌ Invalid request parameters');
      return res.status(400).json({
        success: false,
        error: 'Invalid request. Provide assignmentId and array of submissionIds.'
      });
    }

    console.log(`🔄 Starting batch AI analysis for ${submissionIds.length} submissions`);
    console.log('🔄 Submission IDs:', submissionIds);

    const results = [];
    let processed = 0;
    let failed = 0;

    for (const submissionId of submissionIds) {
      console.log(`🔍 Processing submission: ${submissionId}`);
      
      try {
        const submission = await Submission.findById(submissionId);
        console.log(`🔍 Submission found:`, submission ? 'YES' : 'NO');
        
        if (!submission || !submission.filePath) {
          console.log(`❌ Submission ${submissionId} not found or no file`);
          results.push({
            submissionId,
            success: false,
            error: 'Submission not found or no file attached'
          });
          failed++;
          continue;
        }

        console.log(`🔍 File path: ${submission.filePath}`);
        console.log(`🔍 File name: ${submission.fileName}`);

        // Extract text and analyze
        console.log(`🔍 Starting text extraction for ${submission.fileName}`);
        const textData = await textExtractionService.extractText(
          submission.filePath,
          submission.fileName
        );
        console.log(`🔍 Text extraction result:`, {
          hasText: !!textData.text,
          textLength: textData.text?.length || 0,
          extractionMethod: textData.extractionMethod
        });
        
        if (!textData.text || textData.text.trim().length === 0) {
          console.log(`❌ No text extracted from ${submission.fileName}`);
          results.push({
            submissionId,
            success: false,
            error: 'No text content could be extracted'
          });
          failed++;
          continue;
        }

        console.log(`🔍 Starting AI analysis for ${submission.fileName}`);
        const aiAnalysis = await aiDetectionService.analyzeText(textData.text);
        console.log(`🔍 AI analysis result:`, aiAnalysis);
        
        // Update submission
        submission.aiPercentage = aiAnalysis.aiPercentage;
        submission.aiConfidence = aiAnalysis.confidence;
        submission.aiAnalyzedAt = new Date();
        submission.aiMetadata = {
          category: aiAnalysis.category,
          riskLevel: aiAnalysis.riskLevel,
          extractionMethod: textData.extractionMethod,
          wordCount: textData.wordCount,
          modelUsed: aiAnalysis.modelUsed
        };
        
        await submission.save();

        results.push({
          submissionId,
          success: true,
          aiPercentage: aiAnalysis.aiPercentage,
          category: aiAnalysis.category,
          flagged: aiAnalysis.aiPercentage > 70
        });
        
        processed++;
        console.log(`✅ Processed submission ${submissionId}: ${aiAnalysis.aiPercentage}% AI`);

      } catch (error) {
        console.error(`❌ Failed to process submission ${submissionId}:`, error);
        results.push({
          submissionId,
          success: false,
          error: error.message
        });
        failed++;
      }
    }

    console.log(`🎯 Batch analysis complete: ${processed} processed, ${failed} failed`);

    res.json({
      success: true,
      data: {
        assignmentId,
        processed,
        failed,
        total: submissionIds.length,
        results
      }
    });

  } catch (error) {
    console.error('❌ Batch AI analysis failed:', error);
    
    res.status(500).json({
      success: false,
      error: 'Batch analysis failed',
      details: error.message
    });
  }
};

/**
 * Re-analyze all submissions for an assignment
 * 
 * POST /api/ai-detection/reanalyze/:assignmentId
 * Body: { onlyMissing?: boolean } // if true, analyze only submissions without aiPercentage
 */
export const reanalyzeAssignment = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const { onlyMissing = true } = req.body || {};

    // Verify assignment exists
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      return res.status(404).json({ success: false, error: 'Assignment not found' });
    }

    // Fetch submissions
    const query = { assignmentId };
    const submissions = await Submission.find(query);
    if (!submissions.length) {
      return res.json({ success: true, data: { processed: 0, skipped: 0, failed: 0, results: [] } });
    }

    let processed = 0;
    let skipped = 0;
    let failed = 0;
    const results = [];

    for (const sub of submissions) {
      try {
        if (!sub.filePath) {
          skipped++;
          results.push({ submissionId: sub._id, skipped: true, reason: 'No file attached' });
          continue;
        }
        if (onlyMissing && sub.aiPercentage !== null && sub.aiPercentage !== undefined) {
          skipped++;
          results.push({ submissionId: sub._id, skipped: true, reason: 'Already analyzed' });
          continue;
        }

        const textData = await textExtractionService.extractText(sub.filePath, sub.fileName);
        if (!textData.text || textData.text.trim().length < 1) {
          skipped++;
          results.push({ submissionId: sub._id, skipped: true, reason: 'No text extracted' });
          continue;
        }

        const ai = await aiDetectionService.analyzeText(textData.text);
        await Submission.findByIdAndUpdate(sub._id, {
          aiPercentage: ai.aiPercentage,
          aiConfidence: ai.confidence,
          aiAnalyzedAt: new Date(),
          aiMetadata: {
            category: ai.category,
            riskLevel: ai.riskLevel,
            extractionMethod: textData.extractionMethod,
            wordCount: textData.wordCount,
            modelUsed: ai.modelUsed,
            analyzedAt: new Date()
          }
        });

        processed++;
        results.push({ submissionId: sub._id, success: true, aiPercentage: ai.aiPercentage });
      } catch (err) {
        failed++;
        results.push({ submissionId: sub._id, success: false, error: err.message });
      }
    }

    return res.json({ success: true, data: { assignmentId, processed, skipped, failed, results } });
  } catch (error) {
    console.error('❌ Re-analyze assignment failed:', error);
    return res.status(500).json({ success: false, error: 'Re-analyze failed', details: error.message });
  }
};