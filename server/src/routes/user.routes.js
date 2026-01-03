import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { 
  getStudents, 
  updateProfile, 
  validateProfileUpdate,
  getTeacherStats,
  getStudentStats
} from '../controllers/user.controller.js';

const router = Router();

router.get('/students', auth(['teacher']), getStudents);
router.get('/teacher-stats', auth(['teacher']), getTeacherStats);
router.get('/student-stats', auth(['student']), getStudentStats);
router.patch('/profile', auth(['student', 'teacher']), validateProfileUpdate, updateProfile);

export default router;