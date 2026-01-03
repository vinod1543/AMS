import { body, validationResult, param } from 'express-validator';
import Assignment from '../models/Assignment.js';
import User from '../models/User.js';
import { cancelAssignmentJobs, scheduleAssignmentJobs } from '../jobs/agenda.js';
import { sendEmail } from '../services/emailService.js';
import fs from 'fs';
import path from 'path';

export const validateCreate = [
  body('title').isString().notEmpty(),
  body('description').optional().isString(),
  body('dueAt').isISO8601(),
  body('studentIds').custom((value) => {
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) && parsed.every(id => typeof id === 'string');
      } catch {
        return false;
      }
    }
    return Array.isArray(value) && value.every(id => typeof id === 'string');
  }),
  body('notify24h').optional().custom((value) => {
    if (typeof value === 'string') {
      return value === 'true' || value === 'false';
    }
    return typeof value === 'boolean';
  }),
  body('notifyAtDue').optional().custom((value) => {
    if (typeof value === 'string') {
      return value === 'true' || value === 'false';
    }
    return typeof value === 'boolean';
  }),
];

export async function createAssignment(req, res, next) {
  try {
    console.log('=== CREATE ASSIGNMENT DEBUG ===');
    console.log('Request body:', req.body);
    console.log('File info:', req.file ? {
      filename: req.file.filename,
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      path: req.file.path
    } : 'No file');
    console.log('Headers:', req.headers);
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('❌ Validation errors:', errors.array());
      // If there's a file but validation failed, clean it up
      if (req.file && req.file.path) {
        try {
          fs.unlinkSync(req.file.path);
          console.log('🧹 Cleaned up uploaded file due to validation error');
        } catch (cleanupError) {
          console.error('Error cleaning up file:', cleanupError);
        }
      }
      return res.status(400).json({ errors: errors.array() });
    }
    
    // Parse JSON strings from FormData
    const requestData = { ...req.body };
    console.log('📝 Parsing request data...');
    
    if (typeof requestData.studentIds === 'string') {
      try {
        requestData.studentIds = JSON.parse(requestData.studentIds);
        console.log('✅ Successfully parsed studentIds:', requestData.studentIds);
      } catch (e) {
        console.log('❌ Failed to parse studentIds:', e.message);
        // Clean up file if parsing fails
        if (req.file && req.file.path) {
          try {
            fs.unlinkSync(req.file.path);
            console.log('🧹 Cleaned up uploaded file due to JSON parse error');
          } catch (cleanupError) {
            console.error('Error cleaning up file:', cleanupError);
          }
        }
        return res.status(400).json({ message: 'Invalid studentIds format' });
      }
    }
    
    // Convert string booleans to actual booleans
    if (typeof requestData.notify24h === 'string') {
      requestData.notify24h = requestData.notify24h === 'true';
    }
    if (typeof requestData.notifyAtDue === 'string') {
      requestData.notifyAtDue = requestData.notifyAtDue === 'true';
    }
    
    // Verify all studentIds are valid students
    console.log('👥 Validating student IDs...');
    const students = await User.find({ _id: { $in: requestData.studentIds }, role: 'student' });
    console.log(`Found ${students.length} valid students out of ${requestData.studentIds.length} requested`);
    
    if (students.length !== requestData.studentIds.length) {
      console.log('❌ Some student IDs are invalid');
      // Clean up file if student validation fails
      if (req.file && req.file.path) {
        try {
          fs.unlinkSync(req.file.path);
          console.log('🧹 Cleaned up uploaded file due to invalid student IDs');
        } catch (cleanupError) {
          console.error('Error cleaning up file:', cleanupError);
        }
      }
      return res.status(400).json({ message: 'Some student IDs are invalid' });
    }
    
    const payload = {
      title: requestData.title,
      description: requestData.description,
      dueAt: new Date(requestData.dueAt),
      teacherId: req.user.id,
      studentIds: requestData.studentIds,
      notify24h: requestData.notify24h ?? true,
      notifyAtDue: requestData.notifyAtDue ?? true,
    };

    // Handle file upload if present
    if (req.file) {
      console.log('📎 Processing uploaded file...');
      
      // Verify file still exists (multer should have saved it)
      if (!fs.existsSync(req.file.path)) {
        console.log('❌ Uploaded file not found at path:', req.file.path);
        return res.status(500).json({ message: 'File upload failed - file not saved properly' });
      }
      
      payload.filePath = req.file.path;
      payload.fileName = req.file.originalname;
      payload.fileSize = req.file.size;
      
      console.log('✅ File processed successfully:', {
        fileName: payload.fileName,
        fileSize: payload.fileSize,
        filePath: payload.filePath
      });
    } else {
      console.log('📝 No file attached to assignment');
    }
    
    console.log('💾 Creating assignment in database...');
    console.log('Final payload:', payload);
    
    const assignment = await Assignment.create(payload);
    console.log('✅ Assignment created successfully:', assignment._id);
    
    // Temporarily comment out job scheduling and email to isolate the issue
    /*
    try {
      await scheduleAssignmentJobs(assignment);
      console.log('Assignment jobs scheduled successfully');
    } catch (jobError) {
      console.error('Failed to schedule assignment jobs:', jobError);
      // Don't fail the whole request if job scheduling fails
    }
    
    // Send notification email to students about new assignment
    const teacher = await User.findById(req.user.id);
    try {
      await sendNewAssignmentNotification(assignment, students, teacher);
      console.log('Notification emails sent successfully');
    } catch (emailError) {
      console.error('Failed to send notification emails:', emailError);
      // Don't fail the whole request if email sending fails
    }
    */
    
    res.status(201).json(assignment);
  } catch (err) { 
    console.error('❌ Assignment creation error:', err);
    console.error('Error stack:', err.stack);
    
    // Clean up uploaded file if assignment creation failed
    if (req.file && req.file.path) {
      try {
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
          console.log('🧹 Cleaned up uploaded file due to assignment creation error');
        }
      } catch (cleanupError) {
        console.error('Error cleaning up file after creation error:', cleanupError);
      }
    }
    
    // Send more specific error message
    if (err.name === 'ValidationError') {
      return res.status(400).json({ 
        message: 'Validation error', 
        details: err.message 
      });
    } else if (err.code === 11000) {
      return res.status(400).json({ 
        message: 'Duplicate assignment title or constraint violation' 
      });
    } else {
      return res.status(500).json({ 
        message: 'Internal server error during assignment creation',
        error: process.env.NODE_ENV === 'development' ? err.message : 'Server error'
      });
    }
  }
}

export async function listAssignments(req, res, next) {
  try {
    const user = req.user;
    let filter = {};
    
    if (user.role === 'teacher') {
      filter.teacherId = user.id;
    } else if (user.role === 'student') {
      filter.studentIds = user.id;
    }
    
    const items = await Assignment.find(filter).sort({ dueAt: 1 });
    res.json(items);
  } catch (err) { next(err); }
}

export const validateGet = [param('id').isMongoId()];

export async function getAssignment(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    
    const { id } = req.params;
    const user = req.user;
    
    const assignment = await Assignment.findById(id)
      .populate('teacherId', 'name email')
      .populate('studentIds', 'name email');
    
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }
    
    // Check if user has access to this assignment
    const hasAccess = String(assignment.teacherId._id) === user.id || 
                     assignment.studentIds.some(student => String(student._id) === user.id);
    
    if (!hasAccess) {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    res.json(assignment);
  } catch (err) { next(err); }
}

export const validateUpdate = [
  param('id').isMongoId(),
  body('title').optional().isString(),
  body('description').optional().isString(),
  body('dueAt').optional().isISO8601(),
  body('studentIds').optional().custom((value) => {
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) && parsed.every(id => typeof id === 'string');
      } catch {
        return false;
      }
    }
    return Array.isArray(value) && value.every(id => typeof id === 'string');
  }),
  body('notify24h').optional().custom((value) => {
    if (typeof value === 'string') {
      return value === 'true' || value === 'false';
    }
    return typeof value === 'boolean';
  }),
  body('notifyAtDue').optional().custom((value) => {
    if (typeof value === 'string') {
      return value === 'true' || value === 'false';
    }
    return typeof value === 'boolean';
  }),
];

export async function updateAssignment(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { id } = req.params;
    const assignment = await Assignment.findById(id).populate('studentIds', 'name email');
    if (!assignment) return res.status(404).json({ message: 'Not found' });
    if (String(assignment.teacherId) !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    // Parse JSON strings from FormData
    const updateData = { ...req.body };
    if (typeof updateData.studentIds === 'string') {
      try {
        updateData.studentIds = JSON.parse(updateData.studentIds);
      } catch (e) {
        return res.status(400).json({ message: 'Invalid studentIds format' });
      }
    }
    
    // Convert string booleans to actual booleans
    if (typeof updateData.notify24h === 'string') {
      updateData.notify24h = updateData.notify24h === 'true';
    }
    if (typeof updateData.notifyAtDue === 'string') {
      updateData.notifyAtDue = updateData.notifyAtDue === 'true';
    }

    // Check if due date is being changed
    const oldDueDate = assignment.dueAt;
    const newDueDate = updateData.dueAt ? new Date(updateData.dueAt) : assignment.dueAt;
    const dueDateChanged = oldDueDate.getTime() !== newDueDate.getTime();

    // Handle file upload if present
    let fileUpdates = {};
    if (req.file) {
      // Delete old file if it exists
      if (assignment.filePath && fs.existsSync(assignment.filePath)) {
        fs.unlinkSync(assignment.filePath);
      }
      fileUpdates = {
        filePath: req.file.path,
        fileName: req.file.originalname,
        fileSize: req.file.size,
      };
    }

    // Update assignment
    Object.assign(assignment, updateData.dueAt ? { ...updateData, dueAt: newDueDate, ...fileUpdates } : { ...updateData, ...fileUpdates });
    await assignment.save();
    
    // Handle job scheduling with error handling
    try {
      await scheduleAssignmentJobs(assignment);
      console.log('Assignment jobs scheduled successfully');
    } catch (jobError) {
      console.error('Failed to schedule assignment jobs:', jobError);
    }

    // Send due date change notification if due date was changed
    if (dueDateChanged) {
      try {
        const teacher = await User.findById(req.user.id);
        // Re-populate the assignment to get proper student data
        const populatedAssignment = await Assignment.findById(assignment._id).populate('studentIds', 'name email');
        
        if (populatedAssignment && populatedAssignment.studentIds && populatedAssignment.studentIds.length > 0) {
          await sendDueDateChangeNotification(populatedAssignment, populatedAssignment.studentIds, teacher, oldDueDate, newDueDate);
          console.log('Due date change notifications sent successfully');
        } else {
          console.log('No students to notify for due date change');
        }
      } catch (emailError) {
        console.error('Failed to send due date change emails:', emailError);
      }
    }

    res.json(assignment);
  } catch (err) { next(err); }
}

export const validateDelete = [param('id').isMongoId()];
export async function deleteAssignment(req, res, next) {
  try {
    const { id } = req.params;
    const assignment = await Assignment.findById(id);
    if (!assignment) return res.status(404).json({ message: 'Not found' });
    if (String(assignment.teacherId) !== req.user.id) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    
    // Delete associated file if it exists
    if (assignment.filePath && fs.existsSync(assignment.filePath)) {
      fs.unlinkSync(assignment.filePath);
    }
    
    await assignment.deleteOne();
    await cancelAssignmentJobs(id);
    res.json({ ok: true });
  } catch (err) { next(err); }
}

// View assignment file
export async function viewAssignmentFile(req, res, next) {
  try {
    const { id } = req.params;
    console.log('ViewAssignmentFile request for ID:', id);
    
    const assignment = await Assignment.findById(id);
    if (!assignment) {
      console.log('Assignment not found:', id);
      return res.status(404).json({ message: 'Assignment not found' });
    }
    
    if (!assignment.filePath) {
      console.log('No file attached to assignment:', id);
      return res.status(404).json({ 
        message: 'No file attached to this assignment',
        debug: {
          assignmentId: id,
          fileName: assignment.fileName,
          filePath: assignment.filePath
        }
      });
    }

    // Check if user has access (teacher who created it or assigned student)
    const user = req.user;
    const hasAccess = String(assignment.teacherId) === user.id || assignment.studentIds.includes(user.id);
    
    if (!hasAccess) {
      console.log('Access denied for user:', user.id, 'to assignment:', id);
      return res.status(403).json({ message: 'Access denied' });
    }

    console.log('Checking file path:', assignment.filePath);
    if (!fs.existsSync(assignment.filePath)) {
      console.log('File not found at path:', assignment.filePath);
      return res.status(404).json({ 
        message: 'File not found on server',
        debug: {
          assignmentId: id,
          fileName: assignment.fileName,
          filePath: assignment.filePath,
          fileExists: false
        }
      });
    }

    const fileExt = path.extname(assignment.fileName).toLowerCase();
    let contentType = 'application/octet-stream';
    
    if (fileExt === '.pdf') {
      contentType = 'application/pdf';
    } else if (fileExt === '.doc') {
      contentType = 'application/msword';
    } else if (fileExt === '.docx') {
      contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    }

    console.log('Serving file:', assignment.fileName, 'Type:', contentType);

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${assignment.fileName}"`);
    
    // Stream the file
    const fileStream = fs.createReadStream(assignment.filePath);
    fileStream.pipe(res);
    
  } catch (err) { 
    console.error('ViewAssignmentFile error:', err);
    next(err); 
  }
}

// Helper function to send new assignment notification emails
async function sendNewAssignmentNotification(assignment, students, teacher) {
  const dueDate = assignment.dueAt.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const subject = `📚 New Assignment: "${assignment.title}"`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9fafb;">
      <div style="background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
        <h2 style="color: #1f2937; margin-bottom: 20px; border-bottom: 2px solid #10b981; padding-bottom: 10px;">
          📚 New Assignment Available
        </h2>
        
        <div style="background-color: #ecfdf5; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
          <p style="margin: 0; font-weight: bold; color: #047857;">
            A new assignment has been posted by ${teacher.name}
          </p>
        </div>

        <div style="margin-bottom: 20px;">
          <h3 style="color: #374151; margin-bottom: 10px;">📝 Assignment Details:</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px; font-weight: bold; color: #6b7280; width: 100px;">Title:</td>
              <td style="padding: 8px; color: #1f2937;">${assignment.title}</td>
            </tr>
            <tr>
              <td style="padding: 8px; font-weight: bold; color: #6b7280;">Teacher:</td>
              <td style="padding: 8px; color: #1f2937;">${teacher.name}</td>
            </tr>
            <tr>
              <td style="padding: 8px; font-weight: bold; color: #6b7280;">Due Date:</td>
              <td style="padding: 8px; color: #1f2937;">${dueDate}</td>
            </tr>
            ${assignment.description ? `
            <tr>
              <td style="padding: 8px; font-weight: bold; color: #6b7280; vertical-align: top;">Description:</td>
              <td style="padding: 8px; color: #1f2937;">${assignment.description}</td>
            </tr>
            ` : ''}
          </table>
        </div>

        <div style="background-color: #eff6ff; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
          <h4 style="color: #1e40af; margin-bottom: 10px;">📋 What to do next:</h4>
          <ol style="margin: 0; padding-left: 20px; color: #374151;">
            <li>Log in to the Assignment Management System</li>
            <li>Review the assignment requirements carefully</li>
            <li>Start working on your submission</li>
            <li>Submit your work before the due date</li>
          </ol>
        </div>

        <div style="background-color: #fef3c7; padding: 15px; border-radius: 6px; border-left: 4px solid #f59e0b;">
          <p style="margin: 0; color: #92400e; font-weight: bold;">
            💡 Remember: ${assignment.notify24h ? 'You will receive a reminder 24 hours before the due date.' : 'No automatic reminders are set for this assignment.'}
          </p>
        </div>

        <div style="margin-top: 30px; text-align: center;">
          <a href="http://localhost:5173/assignment/${assignment._id}" style="background-color: #10b981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
            View Assignment Details
          </a>
        </div>

        <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #6b7280;">
          <p>This is an automated notification from the Assignment Management System.</p>
          <p>For questions about this assignment, please contact ${teacher.name}.</p>
        </div>
      </div>
    </div>`;

  // Send email to all students
  for (const student of students) {
    try {
      await sendEmail({ to: student.email, subject, html });
    } catch (err) {
      console.error('Failed to send new assignment email to', student.email, err.message);
    }
  }
}

// Helper function to send due date change notification emails
async function sendDueDateChangeNotification(assignment, students, teacher, oldDueDate, newDueDate) {
  // Validate inputs
  if (!assignment || !students || !teacher || !oldDueDate || !newDueDate) {
    console.error('Invalid parameters for sendDueDateChangeNotification');
    return;
  }
  
  if (!Array.isArray(students) || students.length === 0) {
    console.log('No students to notify for due date change');
    return;
  }
  
  console.log(`Sending due date change notifications to ${students.length} students`);
  
  const oldDueDateStr = oldDueDate.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const newDueDateStr = newDueDate.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const isExtended = newDueDate > oldDueDate;
  const subject = `📅 Due Date ${isExtended ? 'Extended' : 'Changed'}: "${assignment.title}"`;

  // Send email to all students with proper validation
  for (const student of students) {
    if (!student || !student.email) {
      console.error('Invalid student data:', student);
      continue;
    }
    
    try {
      await sendEmail({ 
        to: student.email, 
        subject, 
        html: createDueDateChangeEmailHTML(assignment, teacher, oldDueDateStr, newDueDateStr, isExtended)
      });
      console.log(`Due date change email sent to ${student.email}`);
    } catch (err) {
      console.error('Failed to send due date change email to', student.email, err.message);
    }
  }
}

// Helper function to create due date change email HTML
function createDueDateChangeEmailHTML(assignment, teacher, oldDueDateStr, newDueDateStr, isExtended) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9fafb;">
      <div style="background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
        <h2 style="color: #1f2937; margin-bottom: 20px; border-bottom: 2px solid ${isExtended ? '#10b981' : '#f59e0b'}; padding-bottom: 10px;">
          📅 Due Date ${isExtended ? 'Extended' : 'Updated'}
        </h2>
        
        <div style="background-color: ${isExtended ? '#ecfdf5' : '#fffbeb'}; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
          <p style="margin: 0; font-weight: bold; color: ${isExtended ? '#047857' : '#92400e'};">
            ${teacher.name} has ${isExtended ? 'extended' : 'changed'} the due date for your assignment
          </p>
        </div>

        <div style="margin-bottom: 20px;">
          <h3 style="color: #374151; margin-bottom: 10px;">📝 Assignment Details:</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px; font-weight: bold; color: #6b7280; width: 120px;">Assignment:</td>
              <td style="padding: 8px; color: #1f2937;">${assignment.title}</td>
            </tr>
            <tr>
              <td style="padding: 8px; font-weight: bold; color: #6b7280;">Teacher:</td>
              <td style="padding: 8px; color: #1f2937;">${teacher.name}</td>
            </tr>
          </table>
        </div>

        <div style="background-color: #fee2e2; padding: 15px; border-radius: 6px; margin-bottom: 15px; border-left: 4px solid #dc2626;">
          <h4 style="color: #991b1b; margin-bottom: 8px;">❌ Previous Due Date:</h4>
          <p style="margin: 0; color: #7f1d1d; text-decoration: line-through;">${oldDueDateStr}</p>
        </div>

        <div style="background-color: ${isExtended ? '#d1fae5' : '#fef3c7'}; padding: 15px; border-radius: 6px; margin-bottom: 20px; border-left: 4px solid ${isExtended ? '#10b981' : '#f59e0b'};">
          <h4 style="color: ${isExtended ? '#065f46' : '#92400e'}; margin-bottom: 8px;">${isExtended ? '✅' : '📅'} New Due Date:</h4>
          <p style="margin: 0; color: ${isExtended ? '#047857' : '#78350f'}; font-weight: bold; font-size: 16px;">${newDueDateStr}</p>
        </div>

        <div style="margin-top: 30px; text-align: center;">
          <a href="http://localhost:5173/assignment/${assignment._id}" style="background-color: ${isExtended ? '#10b981' : '#f59e0b'}; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
            View Assignment Details
          </a>
        </div>

        <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #6b7280;">
          <p>This is an automated notification from the Assignment Management System.</p>
          <p>For questions about this change, please contact ${teacher.name}.</p>
        </div>
      </div>
    </div>`;
}
