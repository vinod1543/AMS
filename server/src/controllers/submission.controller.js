import { body, validationResult, param } from 'express-validator';
import Submission from '../models/Submission.js';
import Assignment from '../models/Assignment.js';
import User from '../models/User.js';
import HandwritingAnalysis from '../models/HandwritingAnalysis.js';
import { sendEmail } from '../services/emailService.js';
import { isHandwrittenContent } from '../utils/handwritingAnalyzer.js';
import aiDetectionService from '../services/aiDetectionService.js';
import textExtractionService from '../utils/textExtraction.js';
import fs from 'fs';
import path from 'path';

export const validateSubmit = [
  param('assignmentId').isMongoId(),
  body('contentText').optional().isString(),
];

export async function submitAssignment(req, res, next) {
  console.log('🚀 SubmitAssignment function called');
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('Validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }
    
    const { assignmentId } = req.params;
      console.log('📝 === SUBMISSION REQUEST START ===');
  console.log('🔍 Request details:', {
    method: req.method,
    url: req.url,
    hasFile: !!req.file,
    bodyKeys: Object.keys(req.body || {}),
    assignmentId,
    userId: req.user?.id,
    userRole: req.user?.role
  });
  
  if (req.file) {
    console.log('📁 File details:', {
      originalname: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype,
      hasBuffer: !!req.file.buffer,
      hasPath: !!req.file.path
    });
  }
    
    // Check if assignment exists first
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      console.log('Assignment not found:', assignmentId);
      return res.status(404).json({ message: 'Assignment not found' });
    }
    
    // Check for existing submission
    const existingSubmission = await Submission.findOne({
      assignmentId,
      studentId: req.user.id
    });
    
    // For new submissions, require file or content text
    // For updates, allow keeping existing content
    const hasNewContent = req.file || (req.body.contentText !== undefined && req.body.contentText.trim());
    const hasExistingContent = existingSubmission && (existingSubmission.filePath || existingSubmission.contentText);
    
    // Only require content for completely new submissions
    if (!existingSubmission && !hasNewContent) {
      console.log('No file or content text provided for new submission');
      return res.status(400).json({ message: 'Please provide either a file or text content for your submission' });
    }
    
    console.log('Submission attempt:', {
      assignmentId,
      userId: req.user.id,
      hasFile: !!req.file,
      fileName: req.file?.originalname,
      hasText: !!req.body.contentText,
      isUpdate: !!existingSubmission,
      fileSize: req.file?.size,
      memoryUsage: process.memoryUsage()
    });
    
    // Check if student is assigned to this assignment
    
    // Check if the assignment is still accepting submissions (due date not passed)
    const currentTime = new Date();
    const dueDate = new Date(assignment.dueAt);
    
    if (currentTime > dueDate) {
      console.log('Submission rejected - assignment past due:', {
        currentTime: currentTime.toISOString(),
        dueDate: dueDate.toISOString(),
        assignmentId,
        studentId: req.user.id
      });
      return res.status(403).json({ 
        message: `Submission deadline has passed. This assignment was due on ${dueDate.toLocaleDateString()} at ${dueDate.toLocaleTimeString()}.`,
        dueDate: assignment.dueAt,
        submissionClosed: true
      });
    }
    
    if (!assignment.studentIds.includes(req.user.id)) {
      console.log('Student not assigned to assignment:', req.user.id, 'Assignment students:', assignment.studentIds);
      return res.status(403).json({ message: 'You are not assigned to this assignment' });
    }
    
    // Handle existing submission logic (already fetched above)
    if (existingSubmission) {
      console.log('Existing submission found - checking if update is allowed:', {
        assignmentId,
        studentId: req.user.id,
        existingSubmissionId: existingSubmission._id,
        originalSubmissionDate: existingSubmission.submittedAt,
        dueDate: assignment.dueAt,
        canUpdate: currentTime < dueDate
      });
      
      // Allow updates before due date
      if (currentTime >= dueDate) {
        return res.status(409).json({ 
          message: 'Cannot update submission after the due date has passed.',
          existingSubmission: {
            id: existingSubmission._id,
            submittedAt: existingSubmission.submittedAt,
            fileName: existingSubmission.fileName
          },
          submissionExists: true
        });
      }
      
      // If we reach here, it's an update before due date - we'll handle this below
      console.log('✅ Allowing submission update before due date');
    }
    
    // Build payload for submission - only update fields that are provided
    const payload = {
      assignmentId,
      studentId: req.user.id,
    };
    
    // Update content text if provided, or keep existing if this is an update
    if (req.body.contentText !== undefined) {
      payload.contentText = req.body.contentText;
    } else if (!existingSubmission) {
      payload.contentText = '';
    }
    // If contentText is undefined and existingSubmission exists, keep existing content
    
    // Initialize handwriting analysis fields
    let handwritingAnalysis = {
      isHandwritten: false,
      analysisStatus: 'NOT_APPLICABLE',
      hasSimilarHandwriting: false,
      maxSimilarityScore: 0,
      flaggedForReview: false
    };
    
    // Add file info if uploaded
    if (req.file) {
      payload.fileName = req.file.originalname;
      payload.fileSize = req.file.size;
      payload.fileType = req.file.mimetype;
      
      // For memory storage, save the buffer to disk manually
      if (req.file.buffer) {
        const uploadDir = path.join(process.cwd(), 'uploads');
        if (!fs.existsSync(uploadDir)) {
          fs.mkdirSync(uploadDir, { recursive: true });
        }
        
        const timestamp = Date.now();
        const ext = path.extname(req.file.originalname);
        const name = path.basename(req.file.originalname, ext);
        const sanitizedName = name.replace(/[^a-zA-Z0-9]/g, '_');
        const filename = `${timestamp}_${sanitizedName}${ext}`;
        const filePath = path.join(uploadDir, filename);
        
        fs.writeFileSync(filePath, req.file.buffer);
        payload.filePath = filePath;
        
        console.log('File saved from memory buffer:', {
          originalname: req.file.originalname,
          filename: filename,
          size: req.file.size,
          path: filePath
        });
      } else {
        // Disk storage (fallback)
        payload.filePath = req.file.path;
      }
      
      console.log('File info being saved:', {
        fileName: payload.fileName,
        filePath: payload.filePath,
        fileSize: payload.fileSize,
        fileType: payload.fileType
      });
      
      // Check if file contains handwritten content
      try {
        console.log('Checking if file is handwritten:', req.file.path);
        const isHandwritten = await Promise.race([
          isHandwrittenContent(req.file.path),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 5000))
        ]);
        if (isHandwritten) {
          console.log('Handwritten content detected, will schedule analysis');
          handwritingAnalysis.isHandwritten = true;
          handwritingAnalysis.analysisStatus = 'PENDING';
        } else {
          console.log('No handwritten content detected');
        }
      } catch (error) {
        console.warn('Error checking handwritten content:', error.message);
        // Default to treating as potential handwritten content to be safe
        handwritingAnalysis.isHandwritten = true;
        handwritingAnalysis.analysisStatus = 'PENDING';
      }
    } else {
      console.log('No file in request');
    }
    
    // Add handwriting analysis fields to payload
    payload.handwritingAnalysis = handwritingAnalysis;
    
    // If updating an existing submission, clean up old file if new file is provided
    if (existingSubmission && req.file && existingSubmission.filePath) {
      try {
        if (fs.existsSync(existingSubmission.filePath)) {
          fs.unlinkSync(existingSubmission.filePath);
          console.log('🗑️ Cleaned up old submission file:', existingSubmission.filePath);
        }
      } catch (cleanupError) {
        console.warn('Error cleaning up old submission file:', cleanupError);
      }
    }
    
    console.log('💾 Attempting database operation...');
    let sub;
    try {
      sub = await Submission.findOneAndUpdate(
        { assignmentId, studentId: req.user.id },
        payload,
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      console.log('✅ Database operation successful');
    } catch (dbError) {
      console.error('❌ Database operation failed:', dbError);
      throw dbError;
    }
    
    console.log(existingSubmission ? '🔄 Submission updated:' : '✅ New submission created:', {
      id: sub._id,
      fileName: sub.fileName,
      filePath: sub.filePath,
      hasContentText: !!sub.contentText,
      handwritingAnalysis: sub.handwritingAnalysis,
      isUpdate: !!existingSubmission
    });
    
    // If handwritten content detected, initiate analysis in background
    if (handwritingAnalysis.isHandwritten) {
      setImmediate(() => {
        initiateHandwritingAnalysis(sub).catch(error => {
          console.error('Failed to initiate handwriting analysis:', error);
        });
      });
    }
    
    // Initiate AI detection analysis in background for all submissions with content
    if (sub.filePath || sub.contentText) {
      setImmediate(() => {
        initiateAIDetectionAnalysis(sub).catch(error => {
          console.error('Failed to initiate AI detection analysis:', error);
        });
      });
    }
    
    console.log('✅ Submission completed successfully, sending response');
    res.status(201).json(sub);
  } catch (err) { 
    console.error('❌ Submission error:', err);
    console.error('Error details:', {
      name: err.name,
      message: err.message,
      stack: err.stack,
      assignmentId: req.params.assignmentId,
      userId: req.user?.id
    });
    
    // Clean up uploaded file if submission failed
    if (req.file && req.file.path) {
      try {
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
          console.log('🧹 Cleaned up uploaded file due to submission error');
        }
      } catch (cleanupError) {
        console.error('Error cleaning up file after submission error:', cleanupError);
      }
    }
    
    res.status(500).json({ 
      message: 'Internal server error during submission',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Submission failed'
    });
  }
}

export const validateGrade = [
  param('id').isMongoId(),
  body('grade').isFloat({ min: 0 }),
  body('feedback').optional().isString(),
];

export async function gradeSubmission(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { id } = req.params;
    const sub = await Submission.findById(id)
      .populate('studentId', 'name email')
      .populate('assignmentId', 'title');
    if (!sub) return res.status(404).json({ message: 'Not found' });
    
    sub.grade = req.body.grade;
    sub.feedback = req.body.feedback ?? null;
    sub.status = 'graded';
    await sub.save();
    
    // Send grade notification email to student
    const teacher = await User.findById(req.user.id);
    await sendGradeNotification(sub, teacher);
    
    res.json(sub);
  } catch (err) { next(err); }
}

export const validateListByAssignment = [param('assignmentId').isMongoId()];
export async function listSubmissionsByAssignment(req, res, next) {
  try {
    const { assignmentId } = req.params;
    const items = await Submission.find({ assignmentId })
      .populate('studentId', 'name email')
      .sort({ submittedAt: -1 });
    
    console.log('=== SUBMISSIONS FOR TEACHER ===');
    console.log('Assignment ID:', assignmentId);
    console.log('Found submissions:', items.length);
    items.forEach((sub, index) => {
      console.log(`Submission ${index + 1}:`, {
        id: sub._id,
        student: sub.studentId?.name,
        hasFile: !!sub.filePath,
        fileName: sub.fileName,
        contentText: sub.contentText ? 'Has text' : 'No text'
      });
    });
    
    res.json(items);
  } catch (err) { next(err); }
}

export async function mySubmissions(req, res, next) {
  try {
    const items = await Submission.find({ studentId: req.user.id }).sort({ submittedAt: -1 });
    res.json(items);
  } catch (err) { next(err); }
}

export const validateDownload = [param('id').isMongoId()];
export async function downloadFile(req, res, next) {
  try {
    const { id } = req.params;
    const submission = await Submission.findById(id);
    if (!submission) return res.status(404).json({ message: 'Submission not found' });
    
    // Check permission: student can download own files, teacher can download any
    if (req.user.role === 'student' && String(submission.studentId) !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    
    if (!submission.filePath) {
      return res.status(404).json({ message: 'No file attached to this submission' });
    }
    
    res.download(submission.filePath, submission.fileName, (err) => {
      if (err) {
        console.error('File download error:', err);
        if (!res.headersSent) {
          res.status(404).json({ message: 'File not found' });
        }
      }
    });
  } catch (err) { next(err); }
}

export const validateViewFile = [param('id').isMongoId()];
export async function viewFile(req, res, next) {
  try {
    const { id } = req.params;
    const submission = await Submission.findById(id);
    if (!submission) return res.status(404).json({ message: 'Submission not found' });
    
    if (!submission.filePath) {
      return res.status(404).json({ message: 'No file attached to this submission' });
    }
    
    // Set appropriate headers for inline viewing
    const fs = await import('fs');
    const path = await import('path');
    
    if (!fs.existsSync(submission.filePath)) {
      return res.status(404).json({ message: 'File not found' });
    }
    
    const fileExtension = path.extname(submission.fileName).toLowerCase();
    let contentType = 'application/octet-stream';
    
    switch (fileExtension) {
      case '.pdf':
        contentType = 'application/pdf';
        break;
      case '.doc':
        contentType = 'application/msword';
        break;
      case '.docx':
        contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        break;
    }
    
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${submission.fileName}"`);
    
    // Stream the file
    const fileStream = fs.createReadStream(submission.filePath);
    fileStream.pipe(res);
    
  } catch (err) { next(err); }
}

// Helper function to send grade notification emails
async function sendGradeNotification(submission, teacher) {
  if (!submission.studentId || !submission.studentId.email) {
    console.error('Cannot send grade notification: student email not found');
    return;
  }

  const subject = `📊 Grade Available: "${submission.assignmentId.title}"`;

  const gradeColor = submission.grade >= 90 ? '#10b981' : 
                    submission.grade >= 80 ? '#3b82f6' : 
                    submission.grade >= 70 ? '#f59e0b' : '#ef4444';

  const gradeEmoji = submission.grade >= 90 ? '🎉' : 
                     submission.grade >= 80 ? '👍' : 
                     submission.grade >= 70 ? '📝' : '📚';

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9fafb;">
      <div style="background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
        <h2 style="color: #1f2937; margin-bottom: 20px; border-bottom: 2px solid ${gradeColor}; padding-bottom: 10px;">
          📊 Grade Available
        </h2>
        
        <div style="background-color: #f0f9ff; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
          <p style="margin: 0; font-weight: bold; color: #0369a1;">
            Your assignment has been graded by ${teacher.name}
          </p>
        </div>

        <div style="margin-bottom: 20px;">
          <h3 style="color: #374151; margin-bottom: 10px;">📝 Assignment Details:</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px; font-weight: bold; color: #6b7280; width: 100px;">Assignment:</td>
              <td style="padding: 8px; color: #1f2937;">${submission.assignmentId.title}</td>
            </tr>
            <tr>
              <td style="padding: 8px; font-weight: bold; color: #6b7280;">Teacher:</td>
              <td style="padding: 8px; color: #1f2937;">${teacher.name}</td>
            </tr>
            <tr>
              <td style="padding: 8px; font-weight: bold; color: #6b7280;">Submitted:</td>
              <td style="padding: 8px; color: #1f2937;">${submission.submittedAt.toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}</td>
            </tr>
          </table>
        </div>

        <div style="background-color: ${gradeColor}15; padding: 20px; border-radius: 8px; text-align: center; margin-bottom: 20px; border: 2px solid ${gradeColor};">
          <h3 style="color: ${gradeColor}; margin: 0 0 10px 0; font-size: 24px;">
            ${gradeEmoji} Your Grade
          </h3>
          <div style="font-size: 48px; font-weight: bold; color: ${gradeColor}; margin-bottom: 10px;">
            ${submission.grade}%
          </div>
          <p style="margin: 0; color: #374151; font-weight: 500;">
            ${submission.grade >= 90 ? 'Excellent work!' : 
              submission.grade >= 80 ? 'Great job!' : 
              submission.grade >= 70 ? 'Good effort!' : 'Keep working hard!'}
          </p>
        </div>

        ${submission.feedback ? `
        <div style="background-color: #fffbeb; padding: 15px; border-radius: 6px; margin-bottom: 20px; border-left: 4px solid #f59e0b;">
          <h4 style="color: #92400e; margin-bottom: 10px;">💬 Teacher Feedback:</h4>
          <p style="margin: 0; color: #78350f; white-space: pre-wrap;">${submission.feedback}</p>
        </div>
        ` : ''}

        <div style="background-color: #eff6ff; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
          <h4 style="color: #1e40af; margin-bottom: 10px;">📋 What's next:</h4>
          <ul style="margin: 0; padding-left: 20px; color: #374151;">
            <li>Review your grade and feedback carefully</li>
            <li>If you have questions, contact ${teacher.name}</li>
            <li>Use this feedback to improve in future assignments</li>
            ${submission.grade < 70 ? '<li style="color: #dc2626; font-weight: bold;">Consider seeking additional help or tutoring</li>' : ''}
          </ul>
        </div>

        <div style="margin-top: 30px; text-align: center;">
          <a href="#" style="background-color: ${gradeColor}; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
            View Full Details
          </a>
        </div>

        <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #6b7280;">
          <p>This is an automated notification from the Assignment Management System.</p>
          <p>For questions about your grade, please contact ${teacher.name}.</p>
        </div>
      </div>
    </div>`;

  try {
    await sendEmail({ 
      to: submission.studentId.email, 
      subject, 
      html 
    });
  } catch (err) {
    console.error('Failed to send grade notification email to', submission.studentId.email, err.message);
  }
}

/**
 * Initiate handwriting analysis for a submission in background
 * This function is called asynchronously after submission is saved
 */
async function initiateHandwritingAnalysis(submission) {
  try {
    console.log(`Initiating handwriting analysis for submission ${submission._id}`);
    
    // Check if analysis already exists
    let analysis = await HandwritingAnalysis.findOne({ submissionId: submission._id });
    
    if (analysis) {
      console.log('Handwriting analysis already exists for this submission');
      return;
    }
    
    // Create new analysis record
    analysis = new HandwritingAnalysis({
      submissionId: submission._id,
      assignmentId: submission.assignmentId,
      studentId: submission.studentId,
      analysisStatus: 'PENDING',
      flaggedForReview: false,
      maxSimilarityScore: 0,
      potentialMatchesCount: 0
    });
    
    await analysis.save();
    
    // Update submission with analysis reference
    await Submission.findByIdAndUpdate(submission._id, {
      'handwritingAnalysis.analysisId': analysis._id,
      'handwritingAnalysis.analysisStatus': 'PENDING'
    });
    
    console.log(`Handwriting analysis record created: ${analysis._id}`);
    
    // The actual analysis will be triggered manually by teachers
    // or automatically via batch processing
    
  } catch (error) {
    console.error('Failed to initiate handwriting analysis:', error);
    
    // Update submission status to failed
    await Submission.findByIdAndUpdate(submission._id, {
      'handwritingAnalysis.analysisStatus': 'FAILED'
    });
  }
}

/**
 * Initiate AI detection analysis for a submission in background
 * This function is called asynchronously after submission is saved
 */
async function initiateAIDetectionAnalysis(submission) {
  try {
    console.log(`🤖 Initiating AI detection analysis for submission ${submission._id}`);
    
    // Skip if already analyzed
    if (submission.aiPercentage !== null && submission.aiPercentage !== undefined) {
      console.log('AI analysis already exists for this submission');
      return;
    }
    
    let textContent = '';
    let extractionMethod = 'unknown';
    
    // Extract text content based on submission type
    if (submission.filePath && submission.fileName) {
      // File-based submission - extract text from file
      try {
        console.log(`📄 Extracting text from file: ${submission.fileName}`);
        
        // Check if file format is supported
        if (!textExtractionService.constructor.isSupportedFormat(submission.fileName)) {
          console.log(`❌ Unsupported file format for AI analysis: ${submission.fileName}`);
          return;
        }
        
        const textData = await textExtractionService.extractText(
          submission.filePath,
          submission.fileName
        );
        
        if (!textData.text || textData.text.trim().length === 0) {
          console.log('❌ No text content could be extracted from file');
          return;
        }
        
        textContent = textData.text;
        extractionMethod = textData.extractionMethod;
        
        console.log(`✅ Text extracted: ${textData.wordCount} words (${extractionMethod})`);
        
      } catch (error) {
        console.error('❌ Failed to extract text from file:', error);
        return;
      }
    } else if (submission.contentText) {
      // Text-based submission
      textContent = submission.contentText.trim();
      extractionMethod = 'plain';
      console.log(`📝 Using direct text content: ${textContent.length} characters`);
    } else {
      console.log('❌ No content available for AI analysis');
      return;
    }
    
    // Minimum text length requirement
    if (textContent.length < 50) {
      console.log('❌ Text too short for meaningful AI analysis');
      return;
    }
    
    // Perform AI analysis
    console.log('🔍 Analyzing content with AI model...');
    const aiAnalysis = await aiDetectionService.analyzeText(textContent);
    
    // Calculate word count
    const wordCount = textContent.trim().split(/\s+/).filter(word => word.length > 0).length;
    
    // Update submission with AI analysis results
    const updateData = {
      aiPercentage: aiAnalysis.aiPercentage,
      aiConfidence: aiAnalysis.confidence,
      aiAnalyzedAt: new Date(),
      aiMetadata: {
        category: aiAnalysis.category,
        riskLevel: aiAnalysis.riskLevel,
        extractionMethod: extractionMethod,
        wordCount: wordCount,
        modelUsed: aiAnalysis.modelUsed,
        analyzedAt: new Date()
      }
    };
    
    await Submission.findByIdAndUpdate(submission._id, updateData);
    
    console.log(`✅ AI analysis complete for submission ${submission._id}:`, {
      aiPercentage: aiAnalysis.aiPercentage,
      category: aiAnalysis.category,
      riskLevel: aiAnalysis.riskLevel,
      flagged: aiAnalysis.aiPercentage > 70
    });
    
    // Log if submission is flagged as high-risk
    if (aiAnalysis.aiPercentage > 70) {
      console.log(`🚨 FLAGGED: Submission ${submission._id} has high AI percentage (${aiAnalysis.aiPercentage}%)`);
    }
    
  } catch (error) {
    console.error('❌ Failed to perform AI detection analysis:', error);
    
    // Optionally update submission to indicate analysis failed
    // (keeping it silent to avoid disrupting normal submission flow)
  }
}