import { Router } from 'express';
import * as classController from '../controllers/class.controller.js';
import { requireLogin, requireLecturer } from '../middleware/auth.middleware.js';
import { requireClassMembership, requireClassOwnership } from '../middleware/class-access.middleware.js';
import { uploadSingle } from '../middleware/upload.middleware.js';

const router = Router();

// All class routes require login
router.use(requireLogin);

router.get('/', classController.getMyClasses);
router.post('/', requireLecturer, classController.createClass);
router.post('/join', classController.joinClass);

router.get('/:id', requireClassMembership, classController.getClassById);
router.put('/:id/name', requireLecturer, requireClassOwnership, classController.updateClassName);
router.put('/:id/invite-status', requireLecturer, requireClassOwnership, classController.toggleInviteStatus);

// Students (chỉ giảng viên / trợ giảng lớp được xem danh sách login_id học viên)
router.get('/:id/students', requireLecturer, requireClassOwnership, classController.getClassStudents);
router.post(
  '/:id/students/import',
  requireLecturer,
  requireClassOwnership,
  uploadSingle,
  classController.importStudents
);
router.delete('/:id/students/:studentId', requireLecturer, requireClassOwnership, classController.removeStudentFromClass);

// Attach files to class
router.get('/:id/attach-files', requireClassMembership, classController.getClassAttachFiles);
router.post('/:id/attach-files', requireLecturer, requireClassOwnership, classController.attachFile);
router.delete('/:id/attach-files', requireLecturer, requireClassOwnership, classController.removeAttachFile);

export default router;
