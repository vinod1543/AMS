import { body, validationResult } from 'express-validator';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Assignment from '../models/Assignment.js';
import Submission from '../models/Submission.js';

export async function getStudents(req, res, next) {
  try {
    const students = await User.find({ role: 'student' }).select('_id name email');
    res.json(students);
  } catch (err) { next(err); }
}

export const validateProfileUpdate = [
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('email').isEmail().withMessage('Please provide a valid email'),
  body('currentPassword').optional().isLength({ min: 1 }).withMessage('Current password is required to change password'),
  body('newPassword').optional().isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
];

export async function updateProfile(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    // Find the user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if email is already taken by another user
    if (email !== user.email) {
      const existingUser = await User.findOne({ email, _id: { $ne: userId } });
      if (existingUser) {
        return res.status(400).json({ message: 'Email is already in use' });
      }
    }

    // Update basic information
    user.name = name;
    user.email = email;

    // Handle password change if requested
    if (newPassword && currentPassword) {
      // Verify current password
      const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!isCurrentPasswordValid) {
        return res.status(400).json({ message: 'Current password is incorrect' });
      }

      // Hash and set new password
      const saltRounds = 10;
      user.passwordHash = await bcrypt.hash(newPassword, saltRounds);
    }

    await user.save();

    // Return updated user without password
    const updatedUser = {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt
    };

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get teacher statistics
 * GET /api/users/teacher-stats
 */
export async function getTeacherStats(req, res, next) {
  try {
    const teacherId = req.user.id;

    // Get all assignments created by this teacher
    const assignments = await Assignment.find({ teacherId }).lean();
    const assignmentIds = assignments.map(a => a._id);

    // Get all submissions for teacher's assignments
    const allSubmissions = await Submission.find({ 
      assignmentId: { $in: assignmentIds } 
    }).lean();

    // Calculate statistics
    const totalAssignments = assignments.length;
    const activeAssignments = assignments.filter(a => new Date(a.dueAt) > new Date()).length;
    const totalSubmissions = allSubmissions.length;
    const gradedSubmissions = allSubmissions.filter(sub => sub.graded === true).length;
    
    // Calculate average marks
    const submissionsWithMarks = allSubmissions.filter(sub => 
      sub.marks !== null && sub.marks !== undefined
    );
    const averageMarks = submissionsWithMarks.length > 0 
      ? (submissionsWithMarks.reduce((sum, sub) => sum + sub.marks, 0) / submissionsWithMarks.length).toFixed(1)
      : 0;

    // Additional analytics
    const pendingGrading = totalSubmissions - gradedSubmissions;
    const gradingProgress = totalSubmissions > 0 
      ? Math.round((gradedSubmissions / totalSubmissions) * 100) 
      : 0;

    // AI Analysis statistics
    const aiAnalyzedSubmissions = allSubmissions.filter(sub => 
      sub.aiPercentage !== null && sub.aiPercentage !== undefined
    ).length;

    res.json({
      success: true,
      data: {
        totalAssignments,
        activeAssignments,
        totalSubmissions,
        gradedSubmissions,
        pendingGrading,
        averageMarks: parseFloat(averageMarks),
        gradingProgress,
        aiAnalyzedSubmissions,
        // Additional details
        assignments: assignments.map(a => ({
          id: a._id,
          title: a.title,
          dueAt: a.dueAt,
          isActive: new Date(a.dueAt) > new Date()
        })),
        recentActivity: {
          lastAssignmentCreated: assignments.length > 0 
            ? assignments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0].createdAt
            : null,
          lastGrading: allSubmissions.filter(s => s.gradedAt).length > 0
            ? allSubmissions.filter(s => s.gradedAt)
                .sort((a, b) => new Date(b.gradedAt) - new Date(a.gradedAt))[0].gradedAt
            : null
        }
      }
    });

  } catch (err) {
    console.error('Error fetching teacher stats:', err);
    next(err);
  }
}

/**
 * Get student statistics
 * GET /api/users/student-stats
 */
export async function getStudentStats(req, res, next) {
  try {
    const studentId = req.user.id;

    // Get all submissions by this student
    const submissions = await Submission.find({ studentId }).lean();

    // Calculate statistics
    const totalSubmissions = submissions.length;
    const gradedSubmissions = submissions.filter(sub => sub.graded === true).length;
    const pendingSubmissions = submissions.filter(sub => sub.graded === false).length;

    // Calculate average grade
    const submissionsWithMarks = submissions.filter(sub => 
      sub.marks !== null && sub.marks !== undefined
    );
    const averageGrade = submissionsWithMarks.length > 0 
      ? (submissionsWithMarks.reduce((sum, sub) => sum + sub.marks, 0) / submissionsWithMarks.length).toFixed(1)
      : 0;

    res.json({
      success: true,
      data: {
        totalSubmissions,
        gradedSubmissions,
        pendingSubmissions,
        averageGrade: parseFloat(averageGrade),
        submissions: submissions.map(s => ({
          id: s._id,
          assignmentId: s.assignmentId,
          marks: s.marks,
          graded: s.graded,
          submittedAt: s.submittedAt,
          gradedAt: s.gradedAt
        }))
      }
    });

  } catch (err) {
    console.error('Error fetching student stats:', err);
    next(err);
  }
}