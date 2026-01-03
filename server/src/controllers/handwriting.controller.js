/**
 * Handwriting Analysis Controller
 * 
 * Handles all handwriting analysis operations including:
 * - Feature extraction from submitted files
 * - Similarity comparison between submissions
 * - Batch analysis for assignments
 * - Teacher dashboard data for handwriting analysis
 */

import { body, param, validationResult } from 'express-validator';
import HandwritingAnalysis from '../models/HandwritingAnalysis.js';
import HandwritingMatch from '../models/HandwritingMatch.js';
import Submission from '../models/Submission.js';
import Assignment from '../models/Assignment.js';
import User from '../models/User.js';
import RealHandwritingAnalyzer from '../utils/realHandwritingAnalyzer.js';
import HandwritingSimilarityComparator from '../utils/handwritingSimilarity.js';
import { isHandwrittenContent } from '../utils/handwritingAnalyzer.js';
import path from 'path';
import fs from 'fs';

// Initialize analyzer and comparator (shared instances)
let analyzerInstance = null;
let similarityComparator = null;

/**
 * Initialize handwriting analysis components
 */
async function initializeAnalysisComponents() {
  if (!analyzerInstance) {
    analyzerInstance = new RealHandwritingAnalyzer();
    await analyzerInstance.initialize();
    console.log('Handwriting analyzer initialized');
  }
  
  if (!similarityComparator) {
    similarityComparator = new HandwritingSimilarityComparator({
      // Configure thresholds for similarity classification
      uniqueThreshold: 0.3,
      similarThreshold: 0.6,
      highlySimilarThreshold: 0.8,
      potentialMatchThreshold: 0.9,
      
      // Configure feature weights
      hogWeight: 0.3,
      lbpWeight: 0.2,
      cnnWeight: 0.4,
      statisticalWeight: 0.1
    });
    console.log('Similarity comparator initialized');
  }
}

/**
 * Validation middleware for handwriting analysis requests
 */
export const validateAnalyzeSubmission = [
  param('submissionId').isMongoId().withMessage('Invalid submission ID'),
];

export const validateCheckSimilarity = [
  param('assignmentId').isMongoId().withMessage('Invalid assignment ID'),
  body('threshold').optional().isFloat({ min: 0, max: 1 }).withMessage('Threshold must be between 0 and 1'),
];

export const validateBatchAnalysis = [
  param('assignmentId').isMongoId().withMessage('Invalid assignment ID'),
];

/**
 * Analyze handwriting features for a specific submission
 * POST /api/handwriting/analyze/:submissionId
 */
export async function analyzeSubmissionHandwriting(req, res, next) {
  try {
    console.log('=== HANDWRITING ANALYSIS START ===');
    
    // Validate request
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { submissionId } = req.params;
    console.log(`Analyzing submission: ${submissionId}`);
    
    // Initialize components
    await initializeAnalysisComponents();
    
    // Find the submission
    const submission = await Submission.findById(submissionId)
      .populate('assignmentId')
      .populate('studentId', 'name email');
      
    if (!submission) {
      return res.status(404).json({ message: 'Submission not found' });
    }
    
    // Check if user has permission (teacher or the student who submitted)
    const user = req.user;
    const isTeacher = user.role === 'teacher' && String(submission.assignmentId.teacherId) === user.id;
    const isStudentOwner = user.role === 'student' && String(submission.studentId._id) === user.id;
    
    if (!isTeacher && !isStudentOwner) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // Check if file exists and is suitable for handwriting analysis
    if (!submission.filePath || !fs.existsSync(submission.filePath)) {
      return res.status(400).json({ message: 'Submission file not found' });
    }
    
    // Check if file contains handwritten content
    const isHandwritten = await isHandwrittenContent(submission.filePath);
    if (!isHandwritten) {
      return res.status(400).json({ 
        message: 'File does not appear to contain handwritten content' 
      });
    }
    
    // Check if analysis already exists
    let analysis = await HandwritingAnalysis.findOne({ submissionId });
    
    if (analysis && analysis.analysisStatus === 'COMPLETED') {
      console.log('Analysis already exists and completed');
      return res.json({
        message: 'Analysis already completed',
        analysis
      });
    }
    
    // Create or update analysis record
    if (!analysis) {
      analysis = new HandwritingAnalysis({
        submissionId,
        assignmentId: submission.assignmentId._id,
        studentId: submission.studentId._id,
        analysisStatus: 'PROCESSING',
        processingStartTime: new Date()
      });
    } else {
      analysis.analysisStatus = 'PROCESSING';
      analysis.processingStartTime = new Date();
      analysis.analysisError = null;
    }
    
    await analysis.save();
    
    // Update submission status
    submission.handwritingAnalysis.analysisStatus = 'PROCESSING';
    submission.handwritingAnalysis.isHandwritten = true;
    await submission.save();
    
    // Start analysis in background
    processHandwritingAnalysis(submission, analysis);
    
    res.json({
      message: 'Handwriting analysis started',
      submissionId,
      analysisId: analysis._id,
      status: 'PROCESSING'
    });
    
  } catch (error) {
    console.error('Handwriting analysis error:', error);
    next(error);
  }
}

/**
 * Background process for REAL handwriting analysis
 * Uses actual file content analysis to detect duplicates
 */
async function processHandwritingAnalysis(submission, analysis) {
  try {
    console.log(`🔍 REAL handwriting analysis for submission ${submission._id}`);
    console.log(`📝 DEBUG: analyzerInstance exists? ${!!analyzerInstance}`);
    console.log(`📝 DEBUG: submission data:`, {
      id: submission._id,
      filePath: submission.filePath,
      fileName: submission.fileName,
      hasFile: fs.existsSync(submission.filePath || '')
    });
    
    // Prepare submission data for real analysis
    const submissionData = {
      submissionId: submission._id,
      studentId: submission.studentId,
      filePath: submission.filePath,
      fileName: submission.fileName || 'unknown',
      fileSize: submission.fileSize || 0
    };

    console.log(`📝 DEBUG: About to call analyzerInstance.analyzeSubmission`);
    
    // Perform REAL analysis using the new analyzer
    const analysisResult = await analyzerInstance.analyzeSubmission(submissionData);
    
    console.log(`📝 DEBUG: Analysis result:`, analysisResult);
    
    if (analysisResult.analysisStatus === 'FAILED') {
      throw new Error(analysisResult.error || 'Analysis failed');
    }

    console.log(`✅ REAL analysis completed for submission ${submission._id}`);
    console.log(`   - Content hash: ${analysisResult.contentHash?.substring(0, 16)}...`);
    console.log(`   - Is handwritten: ${analysisResult.isHandwritten}`);

    // Debug the exact structure before assignment
    console.log(`🔧 DEBUG: analysisResult keys:`, Object.keys(analysisResult));
    console.log(`🔧 DEBUG: analysisResult.contentHash direct:`, analysisResult.contentHash);

    // Update analysis with real results
    analysis.features = analysisResult.visualFingerprint ? 
      analysisResult.visualFingerprint.histogram : 
      []; // Use histogram as features
    
    analysis.imageMetadata = {
      contentHash: analysisResult.contentHash,
      visualFingerprint: analysisResult.visualFingerprint,
      fileType: analysisResult.fileType,
      realAnalysis: true
    };
    
    console.log(`🔧 DEBUG: Assigned imageMetadata:`, analysis.imageMetadata);
    console.log(`🔧 DEBUG: contentHash specifically:`, analysis.imageMetadata.contentHash);
    
    analysis.analysisStatus = 'COMPLETED';
    analysis.processingEndTime = new Date();
    analysis.confidence = analysisResult.confidence;
    analysis.isHandwritten = analysisResult.isHandwritten;
    
    await analysis.save();
    
    console.log(`🔧 DEBUG: After save - checking what's in database`);
    const savedAnalysis = await HandwritingAnalysis.findById(analysis._id);
    console.log(`🔧 DEBUG: Saved analysis imageMetadata:`, savedAnalysis.imageMetadata);
    
    // Update submission with analysis reference
    submission.handwritingAnalysis.analysisId = analysis._id;
    submission.handwritingAnalysis.analysisStatus = 'COMPLETED';
    submission.handwritingAnalysis.isHandwritten = analysisResult.isHandwritten;
    await submission.save();
    
    console.log(`💾 REAL handwriting analysis completed for submission ${submission._id}`);
    
    // Trigger REAL similarity comparison
    await performRealSimilarityAnalysis(analysis);
    
  } catch (error) {
    console.error('❌ REAL handwriting analysis failed:', error);
    
    // Update analysis with error status
    analysis.analysisStatus = 'FAILED';
    analysis.analysisError = error.message;
    analysis.processingEndTime = new Date();
    await analysis.save();
    
    // Update submission status
    submission.handwritingAnalysis.analysisStatus = 'FAILED';
    await submission.save();
  }
}

/**
 * Perform REAL similarity analysis against other submissions
 */
async function performRealSimilarityAnalysis(analysis) {
  try {
    console.log(`🔍 REAL similarity analysis for submission ${analysis.submissionId}`);
    
    // Debug: Check all analyses for this assignment first
    const allAnalyses = await HandwritingAnalysis.find({
      assignmentId: analysis.assignmentId
    });
    console.log(`📊 DEBUG: Found ${allAnalyses.length} total analyses for assignment`);
    allAnalyses.forEach((a, i) => {
      console.log(`   ${i+1}. Analysis ${a._id}: status=${a.analysisStatus}, submission=${a.submissionId}`);
    });
    
    // Get all completed analyses for the same assignment (excluding current one)
    const otherAnalyses = await HandwritingAnalysis.find({
      assignmentId: analysis.assignmentId,
      _id: { $ne: analysis._id },
      analysisStatus: 'COMPLETED'
    }).populate('submissionId studentId');
    
    if (otherAnalyses.length === 0) {
      console.log(`No other submissions to compare with for assignment ${analysis.assignmentId}`);
      return;
    }
    
    console.log(`Comparing with ${otherAnalyses.length} other submissions`);
    
    // Prepare current submission data
    const currentSubmission = await Submission.findById(analysis.submissionId);
    console.log(`🔧 DEBUG: analysis.imageMetadata =`, analysis.imageMetadata);
    console.log(`🔧 DEBUG: analysis.imageMetadata?.contentHash =`, analysis.imageMetadata?.contentHash);
    
    const currentData = {
      submissionId: analysis.submissionId,
      studentId: analysis.studentId,
      contentHash: analysis.imageMetadata?.contentHash,
      visualFingerprint: analysis.imageMetadata?.visualFingerprint,
      fileSize: currentSubmission?.fileSize,
      analysisStatus: 'COMPLETED'
    };
    
    // Check each other submission for similarity
    for (const otherAnalysis of otherAnalyses) {
      const otherSubmission = await Submission.findById(otherAnalysis.submissionId);
      console.log(`🔧 DEBUG: otherAnalysis.imageMetadata =`, otherAnalysis.imageMetadata);
      console.log(`🔧 DEBUG: otherAnalysis.imageMetadata?.contentHash =`, otherAnalysis.imageMetadata?.contentHash);
      
      const otherData = {
        submissionId: otherAnalysis.submissionId,
        studentId: otherAnalysis.studentId,
        contentHash: otherAnalysis.imageMetadata?.contentHash,
        visualFingerprint: otherAnalysis.imageMetadata?.visualFingerprint,
        fileSize: otherSubmission?.fileSize,
        analysisStatus: 'COMPLETED'
      };
      
      // Use real analyzer to compare
      const comparison = await analyzerInstance.compareSubmissions(currentData, otherData);
      
      console.log(`🔧 DEBUG: Comparison result:`, {
        similarity: comparison.similarity,
        method: comparison.method,
        isDuplicate: comparison.isDuplicate,
        confidence: comparison.confidence
      });
      
      // If similarity is above threshold, create or update match record
      if (comparison.similarity >= 0.75) {
        console.log(`🚨 REAL SIMILARITY DETECTED: ${(comparison.similarity * 100).toFixed(1)}% between students ${currentData.studentId} and ${otherData.studentId}`);
        
        try {
          // Check if match already exists
          const existingMatch = await HandwritingMatch.findOne({
            $or: [
              { submission1Id: currentData.submissionId, submission2Id: otherData.submissionId },
              { submission1Id: otherData.submissionId, submission2Id: currentData.submissionId }
            ]
          });
          
          console.log(`🔍 Existing match check: ${existingMatch ? 'Found existing' : 'No existing match'}`);
          
          if (!existingMatch) {
            console.log(`🔧 Creating new HandwritingMatch record...`);
            // Create new match record
            const match = new HandwritingMatch({
              submission1Id: currentData.submissionId,
              submission2Id: otherData.submissionId,
              student1Id: currentData.studentId,
              student2Id: otherData.studentId,
              assignmentId: analysis.assignmentId,
              similarityScore: comparison.similarity,
              similarityPercentage: comparison.similarity * 100,
              matchType: comparison.isDuplicate ? 'EXACT_DUPLICATE' : 
                        comparison.similarity > 0.9 ? 'HIGH_SIMILARITY' : 'MODERATE_SIMILARITY',
              status: 'FLAGGED',
              analysisMethod: 'real_content_analysis',
              comparisonData: {
                contentHashMatch: comparison.isDuplicate,
                fileSizeMatch: currentData.fileSize === otherData.fileSize,
                visualSimilarity: comparison.similarity,
                textSimilarity: comparison.similarity
              }
            });
            
            console.log(`🔧 About to save HandwritingMatch:`, {
              similarity: match.similarityScore,
              matchType: match.matchType,
              status: match.status
            });
            
            await match.save();
            console.log(`💾 REAL similarity match saved: ${match._id}`);
          } else {
            console.log(`📋 Match already exists, skipping creation`);
          }
          
          // Always update similarity flags, regardless of whether match already exists
          console.log(`🔧 Updating similarity flags for submissions: ${currentData.submissionId} and ${otherData.submissionId}`);
          await updateSubmissionSimilarityFlags(currentData.submissionId, comparison.similarity, true);
          await updateSubmissionSimilarityFlags(otherData.submissionId, comparison.similarity, true);
          console.log(`✅ Similarity flags updated successfully`);
        } catch (matchError) {
          console.error(`❌ Error creating/saving HandwritingMatch:`, matchError);
        }
      } else {
        console.log(`⚠️ Similarity ${(comparison.similarity * 100).toFixed(1)}% below threshold (75%)`);
      }
    }
    
    console.log(`✅ REAL similarity analysis completed for submission ${analysis.submissionId}`);
    
  } catch (error) {
    console.error('❌ REAL similarity analysis failed:', error);
  }
}

/**
 * Update submission similarity flags
 */
async function updateSubmissionSimilarityFlags(submissionId, similarity, hasSimilarity) {
  try {
    console.log(`🔧 DEBUG: Attempting to update analysis for submission ${submissionId} with similarity ${similarity}`);
    // Update the HandwritingAnalysis record instead of Submission
    const analysis = await HandwritingAnalysis.findOne({ submissionId });
    if (analysis) {
      console.log(`🔧 DEBUG: Found analysis ${analysis._id}, current maxSimilarityScore: ${analysis.maxSimilarityScore}`);
      
      // Update max similarity score
      analysis.maxSimilarityScore = Math.max(
        analysis.maxSimilarityScore || 0,
        similarity
      );
      
      // Set flagged status
      analysis.flaggedForReview = similarity > 0.85;
      
      // Count actual matches from HandwritingMatch collection instead of incrementing
      const matchCount = await HandwritingMatch.countDocuments({
        $or: [
          { submission1Id: submissionId },
          { submission2Id: submissionId }
        ],
        similarityScore: { $gte: 0.75 }
      });
      
      console.log(`🔧 DEBUG: Match count for submission ${submissionId}: ${matchCount}`);
      
      analysis.potentialMatchesCount = matchCount;
      
      await analysis.save();
      console.log(`🔧 Updated analysis ${analysis._id}: maxSimilarityScore=${analysis.maxSimilarityScore}, flaggedForReview=${analysis.flaggedForReview}, potentialMatchesCount=${analysis.potentialMatchesCount}`);
    } else {
      console.log(`⚠️ No analysis found for submission ${submissionId}`);
    }
  } catch (error) {
    console.error('Failed to update analysis similarity flags:', error);
  }
}

/**
 * Generate simple features for similarity comparison
 * This creates consistent features for the same content from different students
 */
function generateSimpleFeatures(fileName, studentId, filePath) {
  const features = {
    embeddings: [],
    quality: 0.8,
    confidence: 0.85,
    imageMetadata: {
      width: 800,
      height: 600,
      pages: 1
    }
  };
  
  // Create a hash-based feature vector that's consistent for same file content
  const baseFeatures = [];
  
  // Generate features based on filename (same file = similar features)
  const fileNameHash = fileName.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (let i = 0; i < Math.min(fileNameHash.length, 20); i++) {
    baseFeatures.push(fileNameHash.charCodeAt(i) / 255);
  }
  
  // Pad to 128 dimensions (typical CNN feature size)
  while (baseFeatures.length < 128) {
    // Use deterministic values based on filename for consistency
    const index = baseFeatures.length;
    const value = (fileNameHash.charCodeAt(index % fileNameHash.length) + index) / 512;
    baseFeatures.push(value);
  }
  
  // Add slight student-specific variation (10% of original values)
  const studentVariation = parseInt(studentId.slice(-4), 16) / 65535 * 0.1;
  features.embeddings = baseFeatures.slice(0, 128).map((f, i) => {
    // Make features more similar for same content, different for different students
    return f + (i % 3 === 0 ? studentVariation : -studentVariation * 0.5);
  });
  
  return features;
}

/**
 * Perform similarity analysis against other submissions in the same assignment
 */
async function performSimilarityAnalysis(analysis) {
  try {
    console.log(`Performing similarity analysis for submission ${analysis.submissionId}`);
    
    // Find other completed analyses for the same assignment (excluding this one)
    const otherAnalyses = await HandwritingAnalysis.find({
      assignmentId: analysis.assignmentId,
      _id: { $ne: analysis._id },
      analysisStatus: 'COMPLETED'
    }).populate('studentId', 'name email');
    
    if (otherAnalyses.length === 0) {
      console.log('No other analyses found for comparison');
      return;
    }
    
    console.log(`Comparing against ${otherAnalyses.length} other submissions`);
    
    // Perform simple cosine similarity comparison
    const currentFeatures = analysis.features.embeddings;
    
    for (const otherAnalysis of otherAnalyses) {
      if (!otherAnalysis.features.embeddings) continue;
      
      const otherFeatures = otherAnalysis.features.embeddings;
      const similarity = calculateCosineSimilarity(currentFeatures, otherFeatures);
      
      console.log(`Similarity with ${otherAnalysis.studentId.name}: ${(similarity * 100).toFixed(1)}%`);
      
      // Classify similarity level
      let classification = 'unique';
      if (similarity > 0.9) classification = 'potential_match';
      else if (similarity > 0.8) classification = 'highly_similar';
      else if (similarity > 0.6) classification = 'similar';
      
      // Add similarity result to current analysis
      if (!analysis.similarityResults) analysis.similarityResults = [];
      analysis.similarityResults.push({
        submissionId: otherAnalysis.submissionId,
        studentId: otherAnalysis.studentId._id,
        similarityScore: similarity,
        classification: classification,
        comparisonDate: new Date()
      });
      
      // Also add to the other analysis (bidirectional)
      if (!otherAnalysis.similarityResults) otherAnalysis.similarityResults = [];
      otherAnalysis.similarityResults.push({
        submissionId: analysis.submissionId,
        studentId: analysis.studentId,
        similarityScore: similarity,
        classification: classification,
        comparisonDate: new Date()
      });
      
      await otherAnalysis.save();
    }
    
    await analysis.save();
    
    console.log(`Similarity analysis completed for submission ${analysis.submissionId}`);
    
  } catch (error) {
    console.error('Similarity analysis failed:', error);
  }
}

/**
 * Calculate cosine similarity between two feature vectors
 */
function calculateCosineSimilarity(vectorA, vectorB) {
  if (!vectorA || !vectorB || vectorA.length !== vectorB.length) {
    return 0;
  }
  
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < vectorA.length; i++) {
    dotProduct += vectorA[i] * vectorB[i];
    normA += vectorA[i] * vectorA[i];
    normB += vectorB[i] * vectorB[i];
  }
  
  const magnitude = Math.sqrt(normA) * Math.sqrt(normB);
  return magnitude === 0 ? 0 : dotProduct / magnitude;
}

/**
 * Update submission flags based on similarity analysis results
 */
async function updateSubmissionFlags(analysis) {
  try {
    const submission = await Submission.findById(analysis.submissionId);
    if (!submission) return;
    
    // Update handwriting analysis fields in submission
    submission.handwritingAnalysis.hasSimilarHandwriting = analysis.flaggedForReview;
    submission.handwritingAnalysis.maxSimilarityScore = analysis.maxSimilarityScore;
    submission.handwritingAnalysis.flaggedForReview = analysis.flaggedForReview;
    
    await submission.save();
    
    // Also update other submissions that were compared
    for (const similarityResult of analysis.similarityResults) {
      const otherSubmission = await Submission.findById(similarityResult.comparedSubmissionId);
      if (otherSubmission) {
        const hasHighSimilarity = similarityResult.similarityScores.overallSimilarity >= 0.8;
        
        if (hasHighSimilarity) {
          otherSubmission.handwritingAnalysis.hasSimilarHandwriting = true;
          otherSubmission.handwritingAnalysis.flaggedForReview = true;
          
          if (similarityResult.similarityScores.overallSimilarity > otherSubmission.handwritingAnalysis.maxSimilarityScore) {
            otherSubmission.handwritingAnalysis.maxSimilarityScore = similarityResult.similarityScores.overallSimilarity;
          }
          
          await otherSubmission.save();
        }
      }
    }
    
  } catch (error) {
    console.error('Failed to update submission flags:', error);
  }
}

/**
 * Check handwriting similarity for an assignment
 * GET /api/handwriting/check-similarity/:assignmentId
 */
export async function checkHandwritingSimilarity(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { assignmentId } = req.params;
    const threshold = parseFloat(req.query.threshold) || 0.8;
    
    console.log(`Checking handwriting similarity for assignment: ${assignmentId}`);
    
    // Check if user is the teacher for this assignment
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }
    
    if (req.user.role !== 'teacher' || String(assignment.teacherId) !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // Find all handwriting analyses for this assignment
    const analyses = await HandwritingAnalysis.find({
      assignmentId,
      analysisStatus: 'COMPLETED'
    })
    .populate('submissionId')
    .populate('studentId', 'name email')
    .sort({ maxSimilarityScore: -1 });
    
    // Filter analyses with similarity above threshold
    const similarSubmissions = analyses.filter(analysis => 
      analysis.maxSimilarityScore >= threshold
    );
    
    // Get detailed similarity information
    const detailedResults = await Promise.all(
      similarSubmissions.map(async (analysis) => {
        const submission = await Submission.findById(analysis.submissionId);
        
        // Get the highest similarity matches
        const topMatches = analysis.similarityResults
          .filter(result => result.similarityScores.overallSimilarity >= threshold)
          .sort((a, b) => b.similarityScores.overallSimilarity - a.similarityScores.overallSimilarity)
          .slice(0, 5); // Top 5 matches
        
        // Populate student information for matches
        const populatedMatches = await Promise.all(
          topMatches.map(async (match) => {
            const matchedStudent = await User.findById(match.comparedStudentId, 'name email');
            const matchedSubmission = await Submission.findById(match.comparedSubmissionId);
            
            return {
              ...match.toObject(),
              matchedStudent,
              matchedSubmission: {
                _id: matchedSubmission._id,
                fileName: matchedSubmission.fileName,
                submittedAt: matchedSubmission.submittedAt
              }
            };
          })
        );
        
        return {
          submissionId: analysis.submissionId,
          student: analysis.studentId,
          submission: {
            fileName: submission.fileName,
            submittedAt: submission.submittedAt
          },
          maxSimilarityScore: analysis.maxSimilarityScore || 0,
          potentialMatchesCount: analysis.potentialMatchesCount || 0,
          flaggedForReview: analysis.flaggedForReview || false,
          matches: populatedMatches,
          analysisDate: analysis.updatedAt
        };
      })
    );
    
    // Generate summary statistics
    const summary = {
      totalSubmissions: analyses.length,
      submissionsAnalyzed: analyses.filter(a => a.analysisStatus === 'COMPLETED').length,
      flaggedSubmissions: similarSubmissions.length,
      averageSimilarity: analyses.length > 0 ? 
        analyses.reduce((sum, a) => sum + a.maxSimilarityScore, 0) / analyses.length : 0,
      highestSimilarity: analyses.length > 0 ? Math.max(...analyses.map(a => a.maxSimilarityScore)) : 0,
      threshold
    };
    
    res.json({
      summary,
      flaggedSubmissions: detailedResults,
      similarityMatches: await getSimilarityMatches(assignmentId), // Add real match data
      assignmentId,
      generatedAt: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Similarity check error:', error);
    next(error);
  }
}

/**
 * Get similarity matches for an assignment from HandwritingMatch collection
 */
async function getSimilarityMatches(assignmentId) {
  try {
    const matches = await HandwritingMatch.find({ assignmentId })
      .populate('student1Id', 'name email')
      .populate('student2Id', 'name email')
      .populate('submission1Id', 'fileName submittedAt')
      .populate('submission2Id', 'fileName submittedAt')
      .sort({ similarityScore: -1 });
    
    console.log(`🔧 DEBUG: Found ${matches.length} total matches for assignment ${assignmentId}`);
    matches.forEach((match, index) => {
      console.log(`🔧 DEBUG: Match ${index + 1}: ${match.student1Id?.name} vs ${match.student2Id?.name}, similarity: ${match.similarityScore}`);
    });
    
    return matches.map(match => ({
      matchId: match._id,
      student1: {
        id: match.student1Id._id,
        name: match.student1Id.name,
        email: match.student1Id.email
      },
      student2: {
        id: match.student2Id._id,
        name: match.student2Id.name,
        email: match.student2Id.email
      },
      submission1: {
        id: match.submission1Id._id,
        fileName: match.submission1Id.fileName,
        submittedAt: match.submission1Id.submittedAt
      },
      submission2: {
        id: match.submission2Id._id,
        fileName: match.submission2Id.fileName,
        submittedAt: match.submission2Id.submittedAt
      },
      similarityScore: match.similarityScore,
      similarityPercentage: match.similarityPercentage,
      matchType: match.matchType,
      status: match.status,
      isExactDuplicate: match.matchType === 'EXACT_DUPLICATE',
      analysisMethod: match.analysisMethod,
      comparisonData: match.comparisonData,
      createdAt: match.createdAt
    }));
  } catch (error) {
    console.error('Error fetching similarity matches:', error);
    return [];
  }
}

/**
 * Perform batch analysis for all submissions in an assignment
 * POST /api/handwriting/batch-analyze/:assignmentId
 */
export async function batchAnalyzeAssignment(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { assignmentId } = req.params;
    
    console.log(`Starting batch analysis for assignment: ${assignmentId}`);
    
    // Clean up old matches for this assignment to prevent duplicates
    console.log(`🧹 Cleaning up old matches for assignment ${assignmentId}`);
    await HandwritingMatch.deleteMany({ assignmentId });
    console.log(`🧹 Old matches cleaned up`);
    
    // Check if user is the teacher for this assignment
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }
    
    if (req.user.role !== 'teacher' || String(assignment.teacherId) !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // Find all submissions for this assignment
    const submissions = await Submission.find({ assignmentId })
      .populate('studentId', 'name email');
    
    if (submissions.length === 0) {
      return res.status(400).json({ message: 'No submissions found for this assignment' });
    }
    
    // Initialize analysis components
    await initializeAnalysisComponents();
    
    // Filter submissions that can be analyzed (have files and are handwritten)
    const analyzableSubmissions = [];
    for (const submission of submissions) {
      if (submission.filePath && fs.existsSync(submission.filePath)) {
        const isHandwritten = await isHandwrittenContent(submission.filePath);
        if (isHandwritten) {
          analyzableSubmissions.push(submission);
        }
      }
    }
    
    if (analyzableSubmissions.length === 0) {
      return res.status(400).json({ 
        message: 'No submissions contain handwritten content suitable for analysis' 
      });
    }
    
    // Start batch processing
    const batchResults = {
      totalSubmissions: submissions.length,
      analyzableSubmissions: analyzableSubmissions.length,
      processedSubmissions: 0,
      failedSubmissions: 0,
      startedAt: new Date().toISOString()
    };
    
    // Process submissions in background
    processBatchAnalysis(analyzableSubmissions, batchResults);
    
    res.json({
      message: 'Batch analysis started',
      assignmentId,
      batchResults
    });
    
  } catch (error) {
    console.error('Batch analysis error:', error);
    next(error);
  }
}

/**
 * Background process for batch analysis
 */
async function processBatchAnalysis(submissions, batchResults) {
  try {
    console.log(`Processing batch analysis for ${submissions.length} submissions`);
    
    for (const submission of submissions) {
      try {
        console.log(`📝 BATCH DEBUG: Processing submission ${submission._id}`);
        
        // Check if analysis already exists
        let analysis = await HandwritingAnalysis.findOne({ submissionId: submission._id });
        
        console.log(`📝 BATCH DEBUG: Existing analysis found? ${!!analysis}`);
        if (analysis) {
          console.log(`📝 BATCH DEBUG: Existing analysis status: ${analysis.analysisStatus}`);
        }
        
        if (!analysis || analysis.analysisStatus !== 'COMPLETED') {
          console.log(`📝 BATCH DEBUG: Creating/updating analysis record`);
          // Create or update analysis record
          if (!analysis) {
            analysis = new HandwritingAnalysis({
              submissionId: submission._id,
              assignmentId: submission.assignmentId,
              studentId: submission.studentId._id,
              analysisStatus: 'PROCESSING',
              processingStartTime: new Date()
            });
          } else {
            analysis.analysisStatus = 'PROCESSING';
            analysis.processingStartTime = new Date();
            analysis.analysisError = null;
          }
          
          await analysis.save();
          console.log(`📝 BATCH DEBUG: Analysis record saved, calling processHandwritingAnalysis`);
          
          // Process the submission
          await processHandwritingAnalysis(submission, analysis);
        } else {
          console.log(`📝 BATCH DEBUG: Found completed analysis, forcing re-analysis for duplicate detection`);
          
          // Force re-analysis to ensure proper similarity detection
          analysis.analysisStatus = 'PROCESSING';
          analysis.processingStartTime = new Date();
          analysis.analysisError = null;
          await analysis.save();
          
          console.log(`📝 BATCH DEBUG: Forced re-analysis, calling processHandwritingAnalysis`);
          await processHandwritingAnalysis(submission, analysis);
        }
        
        batchResults.processedSubmissions++;
        
      } catch (error) {
        console.error(`Failed to process submission ${submission._id}:`, error);
        batchResults.failedSubmissions++;
      }
    }
    
    console.log('Batch analysis completed:', batchResults);
    
  } catch (error) {
    console.error('Batch analysis processing failed:', error);
  }
}

/**
 * Get handwriting analysis status for a submission
 * GET /api/handwriting/status/:submissionId
 */
export async function getAnalysisStatus(req, res, next) {
  try {
    const { submissionId } = req.params;
    
    const analysis = await HandwritingAnalysis.findOne({ submissionId })
      .populate('submissionId')
      .populate('studentId', 'name email');
    
    if (!analysis) {
      return res.status(404).json({ message: 'Analysis not found' });
    }
    
    // Check permissions
    const user = req.user;
    const submission = analysis.submissionId;
    const isTeacher = user.role === 'teacher';
    const isStudentOwner = user.role === 'student' && String(analysis.studentId._id) === user.id;
    
    if (!isTeacher && !isStudentOwner) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    const response = {
      submissionId,
      analysisId: analysis._id,
      status: analysis.analysisStatus,
      processingStartTime: analysis.processingStartTime,
      processingEndTime: analysis.processingEndTime,
      flaggedForReview: analysis.flaggedForReview,
      maxSimilarityScore: analysis.maxSimilarityScore,
      potentialMatchesCount: analysis.potentialMatchesCount
    };
    
    // Include detailed results for teachers
    if (isTeacher) {
      response.similarityResults = analysis.similarityResults;
      response.imageMetadata = analysis.imageMetadata;
    }
    
    res.json(response);
    
  } catch (error) {
    console.error('Get analysis status error:', error);
    next(error);
  }
}

/**
 * Get assignment handwriting analysis summary
 * GET /api/handwriting/assignment-summary/:assignmentId
 */
export async function getAssignmentAnalysisSummary(req, res, next) {
  try {
    const { assignmentId } = req.params;
    
    // Check if user is the teacher for this assignment
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }
    
    if (req.user.role !== 'teacher' || String(assignment.teacherId) !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // First, get the total number of submissions for this assignment
    const totalSubmissions = await Submission.countDocuments({ assignmentId });
    
    // If no submissions exist, return appropriate response
    if (totalSubmissions === 0) {
      return res.json({
        assignmentId,
        summary: {
          assignmentTitle: assignment.title,
          totalSubmissions: 0,
          analyzedSubmissions: 0,
          flaggedSubmissions: 0,
          averageSimilarity: 0,
          maxSimilarityFound: 0,
          statusBreakdown: {
            completed: 0,
            processing: 0,
            failed: 0,
            pending: 0
          }
        },
        analyses: [],
        generatedAt: new Date().toISOString()
      });
    }
    
    // Get summary using static method
    const summaryStats = await HandwritingAnalysis.getAssignmentSummary(assignmentId);
    
    // Get detailed analysis information
    const analyses = await HandwritingAnalysis.find({ assignmentId })
      .populate('studentId', 'name email')
      .select('analysisStatus flaggedForReview maxSimilarityScore potentialMatchesCount createdAt');
    
    const summary = summaryStats[0] || {
      totalSubmissions: totalSubmissions,
      analyzedSubmissions: analyses.length,
      flaggedSubmissions: 0,
      averageSimilarity: 0,
      maxSimilarityFound: 0
    };
    
    // Add status breakdown
    const statusBreakdown = {
      completed: analyses.filter(a => a.analysisStatus === 'COMPLETED').length,
      processing: analyses.filter(a => a.analysisStatus === 'PROCESSING').length,
      failed: analyses.filter(a => a.analysisStatus === 'FAILED').length,
      pending: analyses.filter(a => a.analysisStatus === 'PENDING').length
    };
    
    res.json({
      assignmentId,
      summary: {
        assignmentTitle: assignment.title,
        totalSubmissions: totalSubmissions,
        analyzedSubmissions: summary.analyzedSubmissions || analyses.length,
        flaggedSubmissions: summary.flaggedSubmissions || analyses.filter(a => a.flaggedForReview).length,
        averageSimilarity: summary.averageSimilarity || 0,
        maxSimilarityFound: summary.maxSimilarityFound || 0,
        statusBreakdown
      },
      analyses: analyses.map(a => ({
        studentId: a.studentId._id,
        studentName: a.studentId.name,
        status: a.analysisStatus,
        flagged: a.flaggedForReview,
        maxSimilarity: a.maxSimilarityScore,
        matchesCount: a.potentialMatchesCount,
        analyzedAt: a.createdAt
      })),
      generatedAt: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Assignment summary error:', error);
    next(error);
  }
}

/**
 * Delete handwriting analysis for a submission
 * DELETE /api/handwriting/analysis/:submissionId
 */
export async function deleteAnalysis(req, res, next) {
  try {
    const { submissionId } = req.params;
    
    const analysis = await HandwritingAnalysis.findOne({ submissionId })
      .populate('submissionId');
    
    if (!analysis) {
      return res.status(404).json({ message: 'Analysis not found' });
    }
    
    // Check if user is the teacher for this assignment
    const submission = analysis.submissionId;
    const assignment = await Assignment.findById(submission.assignmentId);
    
    if (req.user.role !== 'teacher' || String(assignment.teacherId) !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // Delete the analysis
    await HandwritingAnalysis.deleteOne({ _id: analysis._id });
    
    // Update submission
    await Submission.findByIdAndUpdate(submissionId, {
      'handwritingAnalysis.analysisId': null,
      'handwritingAnalysis.analysisStatus': 'NOT_APPLICABLE',
      'handwritingAnalysis.hasSimilarHandwriting': false,
      'handwritingAnalysis.maxSimilarityScore': 0,
      'handwritingAnalysis.flaggedForReview': false
    });
    
    res.json({ message: 'Analysis deleted successfully' });
    
  } catch (error) {
    console.error('Delete analysis error:', error);
    next(error);
  }
}

export default {
  analyzeSubmissionHandwriting,
  checkHandwritingSimilarity,
  batchAnalyzeAssignment,
  getAnalysisStatus,
  getAssignmentAnalysisSummary,
  deleteAnalysis
};