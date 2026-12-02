import { Router } from 'express';
import * as exerciseController from '../controllers/exercise.controller.js';
import { requireLogin, requireLecturer, requireStudent } from '../middleware/auth.middleware.js';
import { requireClassMembership, requireClassOwnership } from '../middleware/class-access.middleware.js';
import { uploadArray, formOnly } from '../middleware/upload.middleware.js';

const router = Router();
router.use(requireLogin);

// Exercises of a class
router.get('/class/:classId', requireClassMembership, exerciseController.getExercisesByClass);

// Lecturer routes (ownership verified in controller by classId / exerciseId)
router.post('/', requireLecturer, formOnly, exerciseController.createExercise);
router.put('/:id', requireLecturer, formOnly, exerciseController.updateExercise);
router.delete('/:id', requireLecturer, exerciseController.deleteExercise);
router.get('/:id', requireLecturer, exerciseController.getExerciseForLecturer);

// Submission management (lecturer)
router.get('/class/:classId/submissions/:exerciseId', requireLecturer, requireClassOwnership, exerciseController.getSubmissionStatus);
router.get('/class/:classId/submissions/:exerciseId/download', requireLecturer, requireClassOwnership, exerciseController.downloadSubmissions);

// Student submission routes (membership & deadline verified in controller)
router.post('/:exerciseId/submit', requireStudent, uploadArray, exerciseController.submitExercise);
router.delete('/:exerciseId/submit', requireStudent, formOnly, exerciseController.unsubmitExercise);
router.get('/:exerciseId/submit', requireStudent, exerciseController.getSubmittedFiles);
router.delete('/:exerciseId/submit/file', requireStudent, formOnly, exerciseController.deleteSubmittedFile);

export default router;
