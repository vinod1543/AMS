/**
 * Grading Controller
 * 
 * Handles bulk grading and feedback operations for assignments.
 * Provides endpoints for teachers to efficiently grade multiple submissions.
 */

import Submission from '../models/Submission.js';
import Assignment from '../models/Assignment.js';
import User from '../models/User.js';

/**
 * Get all submissions for bulk grading
 * 
 * GET /api/grading/:assignmentId
 * 
 * Returns submissions with student details, AI analysis, and current grading status
 */
export const getSubmissionsForGrading = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const teacherId = req.user.id;

    console.log(`📚 Fetching submissions for grading: Assignment ${assignmentId}`);

    // Verify assignment exists and belongs to teacher
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      return res.status(404).json({
        success: false,
        error: 'Assignment not found'
      });
    }

    if (assignment.teacherId.toString() !== teacherId) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. You can only grade your own assignments.'
      });
    }

    // Get all submissions with student details
    const submissions = await Submission.find({ assignmentId })
      .populate('studentId', 'name email')
      .populate('gradedBy', 'name')
      .sort({ submittedAt: -1 })
      .lean();

    console.log(`📝 Found ${submissions.length} submissions`);
    
    // Debug: Log the first submission to see AI data structure
    if (submissions.length > 0) {
      console.log('🔍 Sample submission data:', JSON.stringify({
        id: submissions[0]._id,
        fileName: submissions[0].fileName,
        aiPercentage: submissions[0].aiPercentage,
        aiConfidence: submissions[0].aiConfidence,
        aiMetadata: submissions[0].aiMetadata,
        aiAnalyzedAt: submissions[0].aiAnalyzedAt
      }, null, 2));
    }

    // Format submissions for grading interface
    const gradingData = submissions.map(submission => ({
      submissionId: submission._id,
      studentId: submission.studentId._id,
      studentName: submission.studentId.name,
      studentEmail: submission.studentId.email,
      fileName: submission.fileName,
      filePath: submission.filePath,
      fileSize: submission.fileSize,
      submittedAt: submission.submittedAt,
      
      // Current grading status
      marks: submission.marks || submission.grade || null,
      feedback: submission.feedback || '',
      graded: submission.graded || false,
      gradedBy: submission.gradedBy ? submission.gradedBy.name : null,
      gradedAt: submission.gradedAt,
      
      // AI Detection data
      aiPercentage: submission.aiPercentage !== null && submission.aiPercentage !== undefined 
        ? submission.aiPercentage 
        : null,
      aiConfidence: submission.aiConfidence || null,
      aiCategory: submission.aiMetadata?.category || null,
      aiRiskLevel: submission.aiMetadata?.riskLevel || null,
      
      // Handwriting Analysis data
      isHandwritten: submission.handwritingAnalysis?.isHandwritten || false,
      handwritingConfidence: submission.handwritingAnalysis?.confidence || null,
      
      // Plagiarism data (if available)
      plagiarismPercentage: submission.plagiarismPercentage || null,
      
      // File download URL
      downloadUrl: submission.filePath ? `/api/submissions/download/${submission._id}` : null
    }));

    // Calculate grading statistics
    const totalSubmissions = submissions.length;
    const gradedSubmissions = submissions.filter(s => s.graded).length;
    const pendingGrading = totalSubmissions - gradedSubmissions;
    const averageMarks = submissions.length > 0 
      ? submissions
          .filter(s => s.marks !== null || s.grade !== null)
          .reduce((sum, s) => sum + (s.marks || s.grade || 0), 0) / 
          submissions.filter(s => s.marks !== null || s.grade !== null).length
      : 0;

    res.json({
      success: true,
      data: {
        assignmentId,
        assignmentTitle: assignment.title,
        assignmentMaxMarks: assignment.maxMarks || 100,
        assignmentDueDate: assignment.dueDate,
        submissions: gradingData,
        statistics: {
          totalSubmissions,
          gradedSubmissions,
          pendingGrading,
          averageMarks: Math.round(averageMarks * 10) / 10,
          gradingProgress: totalSubmissions > 0 ? Math.round((gradedSubmissions / totalSubmissions) * 100) : 0
        }
      }
    });

  } catch (error) {
    console.error('❌ Failed to fetch submissions for grading:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch submissions for grading',
      details: error.message
    });
  }
};

/**
 * Bulk update grades and feedback
 * 
 * PATCH /api/grading/update
 * 
 * Body: {
 *   assignmentId: "507f1f77bcf86cd799439011",
 *   grades: [
 *     { studentId: "507f1f77bcf86cd799439012", marks: 85, feedback: "Great work!" },
 *     { studentId: "507f1f77bcf86cd799439013", marks: 78, feedback: "Good effort" }
 *   ]
 * }
 */
export const bulkUpdateGrades = async (req, res) => {
  try {
    const { assignmentId, grades } = req.body;
    const teacherId = req.user.id;

    console.log(`📝 Bulk updating grades for assignment: ${assignmentId}`);
    console.log(`📝 Updating ${grades.length} submissions`);

    // Validate input
    if (!assignmentId || !Array.isArray(grades) || grades.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request. Provide assignmentId and array of grades.'
      });
    }

    // Verify assignment belongs to teacher
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      return res.status(404).json({
        success: false,
        error: 'Assignment not found'
      });
    }

    if (assignment.teacherId.toString() !== teacherId) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. You can only grade your own assignments.'
      });
    }

    // Prepare bulk operations
    const bulkOps = [];
    const currentTime = new Date();

    for (const gradeUpdate of grades) {
      const { studentId, marks, feedback } = gradeUpdate;

      if (!studentId) continue;

      const updateFields = {
        gradedBy: teacherId,
        gradedAt: currentTime
      };

      // Update marks if provided
      if (marks !== undefined && marks !== null) {
        updateFields.marks = Number(marks);
        updateFields.grade = Number(marks); // Keep both for backward compatibility
        updateFields.graded = true;
      }

      // Update feedback if provided
      if (feedback !== undefined) {
        updateFields.feedback = feedback.trim();
      }

      // Update status to graded if marks are provided
      if (marks !== undefined && marks !== null) {
        updateFields.status = 'graded';
      }

      bulkOps.push({
        updateOne: {
          filter: { 
            assignmentId: assignmentId,
            studentId: studentId
          },
          update: { $set: updateFields },
          upsert: false
        }
      });
    }

    // Execute bulk update
    const result = await Submission.bulkWrite(bulkOps);

    console.log(`✅ Bulk grading completed: ${result.modifiedCount} submissions updated`);

    res.json({
      success: true,
      data: {
        updatedCount: result.modifiedCount,
        matchedCount: result.matchedCount,
        message: `Successfully updated ${result.modifiedCount} submissions`
      }
    });

  } catch (error) {
    console.error('❌ Failed to bulk update grades:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update grades',
      details: error.message
    });
  }
};

/**
 * Get grading summary and analytics
 * 
 * GET /api/grading/summary/:assignmentId
 */
export const getGradingSummary = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const teacherId = req.user.id;

    // Verify assignment belongs to teacher
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      return res.status(404).json({
        success: false,
        error: 'Assignment not found'
      });
    }

    if (assignment.teacherId.toString() !== teacherId) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    // Get all submissions
    const submissions = await Submission.find({ assignmentId }).lean();

    // Calculate analytics
    const gradedSubmissions = submissions.filter(s => s.graded && (s.marks !== null || s.grade !== null));
    const marks = gradedSubmissions.map(s => s.marks || s.grade || 0);

    const analytics = {
      totalSubmissions: submissions.length,
      gradedSubmissions: gradedSubmissions.length,
      pendingGrading: submissions.length - gradedSubmissions.length,
      
      // Grade statistics
      averageMarks: marks.length > 0 ? Math.round((marks.reduce((a, b) => a + b, 0) / marks.length) * 10) / 10 : 0,
      highestMarks: marks.length > 0 ? Math.max(...marks) : 0,
      lowestMarks: marks.length > 0 ? Math.min(...marks) : 0,
      
      // Grade distribution
      gradeDistribution: {
        excellent: marks.filter(m => m >= 90).length,
        good: marks.filter(m => m >= 80 && m < 90).length,
        satisfactory: marks.filter(m => m >= 70 && m < 80).length,
        needsImprovement: marks.filter(m => m >= 60 && m < 70).length,
        failing: marks.filter(m => m < 60).length
      },
      
      // AI Detection summary
      aiDetectionSummary: {
        totalAnalyzed: submissions.filter(s => s.aiPercentage !== null).length,
        highRisk: submissions.filter(s => s.aiPercentage > 70).length,
        mediumRisk: submissions.filter(s => s.aiPercentage > 30 && s.aiPercentage <= 70).length,
        lowRisk: submissions.filter(s => s.aiPercentage <= 30).length
      }
    };

    res.json({
      success: true,
      data: {
        assignmentTitle: assignment.title,
        maxMarks: assignment.maxMarks || 100,
        analytics
      }
    });

  } catch (error) {
    console.error('❌ Failed to get grading summary:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get grading summary',
      details: error.message
    });
  }
};

/**
 * Auto-save single grade update
 * 
 * PATCH /api/grading/autosave
 * 
 * For real-time saving as teacher types
 */
export const autoSaveGrade = async (req, res) => {
  try {
    const { assignmentId, studentId, marks, feedback } = req.body;
    const teacherId = req.user.id;

    // Verify assignment belongs to teacher
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment || assignment.teacherId.toString() !== teacherId) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    const updateFields = {
      gradedBy: teacherId,
      gradedAt: new Date()
    };

    if (marks !== undefined && marks !== null) {
      updateFields.marks = Number(marks);
      updateFields.grade = Number(marks);
      updateFields.graded = true;
      updateFields.status = 'graded';
    }

    if (feedback !== undefined) {
      updateFields.feedback = feedback.trim();
    }

    const result = await Submission.findOneAndUpdate(
      { assignmentId, studentId },
      { $set: updateFields },
      { new: true }
    );

    if (!result) {
      return res.status(404).json({
        success: false,
        error: 'Submission not found'
      });
    }

    res.json({
      success: true,
      data: {
        submissionId: result._id,
        marks: result.marks,
        feedback: result.feedback,
        savedAt: result.gradedAt
      }
    });

  } catch (error) {
    console.error('❌ Auto-save failed:', error);
    res.status(500).json({
      success: false,
      error: 'Auto-save failed',
      details: error.message
    });
  }
};