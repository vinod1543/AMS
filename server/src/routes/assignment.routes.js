import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { createAssignment, deleteAssignment, getAssignment, listAssignments, updateAssignment, validateCreate, validateDelete, validateGet, validateUpdate, viewAssignmentFile } from '../controllers/assignment.controller.js';

const router = Router();

// Middleware to handle multer errors specifically
const handleMulterError = (err, req, res, next) => {
  console.error('Multer error:', err);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'File too large. Maximum size is 10MB.' });
  }
  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ message: 'Unexpected file field.' });
  }
  if (err.message && err.message.includes('Invalid file type')) {
    return res.status(400).json({ message: err.message });
  }
  next(err);
};

router.get('/', auth(['student', 'teacher']), listAssignments);
router.get('/debug/:id', auth(['student', 'teacher']), async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.json({ error: 'Assignment not found' });
    }
    
    const fileExists = assignment.filePath ? require('fs').existsSync(assignment.filePath) : false;
    
    res.json({
      id: assignment._id,
      title: assignment.title,
      fileName: assignment.fileName,
      filePath: assignment.filePath,
      fileExists,
      hasFile: !!assignment.fileName,
      endpoint: `/api/assignments/${assignment._id}/file`
    });
  } catch (error) {
    res.json({ error: error.message });
  }
});
router.get('/:id', auth(['student', 'teacher']), validateGet, getAssignment);
router.post('/', auth(['teacher']), upload.single('file'), handleMulterError, validateCreate, createAssignment);
router.patch('/:id', auth(['teacher']), upload.single('file'), handleMulterError, validateUpdate, updateAssignment);
router.delete('/:id', auth(['teacher']), validateDelete, deleteAssignment);
router.get('/:id/file', auth(['student', 'teacher']), viewAssignmentFile);

export default router;
