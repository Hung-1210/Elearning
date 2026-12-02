import { Request, Response } from 'express';
import * as exerciseService from '../services/exercise.service.js';
import * as classService from '../services/class.service.js';
import * as documentService from '../services/document.service.js';
import { ApiResponse } from '../models/types.js';
import path from 'path';
import fs from 'fs';
import os from 'os';
import crypto from 'node:crypto';
import archiver from 'archiver';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const p = (v: string | string[]) => parseInt(Array.isArray(v) ? v[0] : v, 10);

function resolveSafeUploadPath(relPath: string): string | null {
  const resolved = path.resolve(UPLOADS_DIR, relPath);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
  return resolved;
}

function parseAttachFileIds(raw: unknown): number[] {
  if (!raw) return [];
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!Array.isArray(parsed)) return [];
  return parsed.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0);
}

export async function getExercisesByClass(req: Request, res: Response): Promise<void> {
  try {
    const classId = p(req.params.classId);
    const { userId, isLecturer } = req.user!;
    const exercises = await exerciseService.getAllExercisesForClass(classId, userId, isLecturer);
    res.json({ success: true, data: exercises } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function createExercise(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const { classId, name, description, startTime, endTime, attachFileIds } = req.body;
    const classIdNum = parseInt(String(classId ?? ''), 10);
    if (!classIdNum || Number.isNaN(classIdNum)) {
      res.status(400).json({ success: false, error: 'Mã lớp học không hợp lệ' });
      return;
    }

    const ownsClass = await classService.checkLecturerOwnsClass(userId, classIdNum);
    if (!ownsClass) {
      res.status(403).json({ success: false, error: 'Bạn không có quyền quản trị lớp học này' });
      return;
    }

    let fileIds: number[] = [];
    try {
      fileIds = parseAttachFileIds(attachFileIds);
    } catch {
      res.status(400).json({ success: false, error: 'Danh sách tệp đính kèm không hợp lệ' });
      return;
    }

    // Verify lecturer owns all attached documents
    for (const docId of fileIds) {
      const ownsDoc = await documentService.checkDocFileOwnership(userId, docId);
      if (!ownsDoc) {
        res.status(403).json({ success: false, error: 'Tệp đính kèm không thuộc kho tài liệu của bạn' });
        return;
      }
    }

    const exercise = await exerciseService.createExercise(
      classIdNum, startTime, endTime, String(name ?? '').trim(), String(description ?? '')
    );
    for (const docId of fileIds) {
      await exerciseService.attachFileToExercise(exercise.id, docId);
    }
    const fullExercise = await exerciseService.getExerciseInfoForLecturer(exercise.id);
    const attachFiles = await exerciseService.getAttachFilesOfExercise(exercise.id);
    res.status(201).json({ success: true, data: { ...fullExercise, attachFiles } } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function updateExercise(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const exerciseId = p(req.params.id);
    const existing = await exerciseService.getExerciseById(exerciseId);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Không tìm thấy bài tập' });
      return;
    }

    const ownsClass = await classService.checkLecturerOwnsClass(userId, existing.class_id);
    if (!ownsClass) {
      res.status(403).json({ success: false, error: 'Bạn không có quyền chỉnh sửa bài tập này' });
      return;
    }

    const { name, description, startTime, endTime, attachFileIds } = req.body;
    let fileIds: number[] = [];
    try {
      fileIds = parseAttachFileIds(attachFileIds);
    } catch {
      res.status(400).json({ success: false, error: 'Danh sách tệp đính kèm không hợp lệ' });
      return;
    }

    for (const docId of fileIds) {
      const ownsDoc = await documentService.checkDocFileOwnership(userId, docId);
      if (!ownsDoc) {
        res.status(403).json({ success: false, error: 'Tệp đính kèm không thuộc kho tài liệu của bạn' });
        return;
      }
    }

    await exerciseService.updateExercise(exerciseId, startTime, endTime, String(name ?? '').trim(), String(description ?? ''));
    await exerciseService.resetExerciseAttachFiles(exerciseId);
    for (const docId of fileIds) {
      await exerciseService.attachFileToExercise(exerciseId, docId);
    }
    const fullExercise = await exerciseService.getExerciseInfoForLecturer(exerciseId);
    const attachFiles = await exerciseService.getAttachFilesOfExercise(exerciseId);
    res.json({ success: true, data: { ...fullExercise, attachFiles } } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function deleteExercise(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const exerciseId = p(req.params.id);
    const existing = await exerciseService.getExerciseById(exerciseId);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Không tìm thấy bài tập' });
      return;
    }

    const ownsClass = await classService.checkLecturerOwnsClass(userId, existing.class_id);
    if (!ownsClass) {
      res.status(403).json({ success: false, error: 'Bạn không có quyền xóa bài tập này' });
      return;
    }

    const submittedFiles = await exerciseService.getAllSubmittedExerciseFiles(exerciseId);
    await Promise.all(
      submittedFiles.map(({ file_name }) => {
        const safePath = resolveSafeUploadPath(file_name);
        return safePath ? fs.promises.unlink(safePath).catch(() => {}) : Promise.resolve();
      }),
    );
    await exerciseService.deleteExercise(exerciseId);
    res.json({ success: true, message: 'Xóa bài tập thành công' } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function getExerciseForLecturer(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const exerciseId = p(req.params.id);
    const existing = await exerciseService.getExerciseById(exerciseId);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Không tìm thấy bài tập' });
      return;
    }
    const ownsClass = await classService.checkLecturerOwnsClass(userId, existing.class_id);
    if (!ownsClass) {
      res.status(403).json({ success: false, error: 'Bạn không có quyền xem bài tập này' });
      return;
    }

    const exercise = await exerciseService.getExerciseInfoForLecturer(exerciseId);
    const attachFiles = await exerciseService.getAttachFilesOfExercise(exerciseId);
    res.json({ success: true, data: { ...exercise, attachFiles } } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function getSubmissionStatus(req: Request, res: Response): Promise<void> {
  try {
    const classId = p(req.params.classId);
    const exerciseId = p(req.params.exerciseId);
    const existing = await exerciseService.getExerciseById(exerciseId);
    if (!existing || existing.class_id !== classId) {
      res.status(404).json({ success: false, error: 'Không tìm thấy bài tập trong lớp này' });
      return;
    }
    const students = await exerciseService.getStudentsSubmissionStatus(classId, exerciseId);
    res.json({ success: true, data: students } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function downloadSubmissions(req: Request, res: Response): Promise<void> {
  let tempDir = '';
  let zipPath = '';
  const cleanup = () => {
    if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
    if (zipPath && fs.existsSync(zipPath)) {
      try { fs.unlinkSync(zipPath); } catch {}
    }
  };

  try {
    const classId = p(req.params.classId);
    const exerciseId = p(req.params.exerciseId);

    const existing = await exerciseService.getExerciseById(exerciseId);
    if (!existing || existing.class_id !== classId) {
      res.status(404).json({ success: false, error: 'Không tìm thấy bài tập trong lớp này' });
      return;
    }

    const listOfStudentAndFiles = await exerciseService.getStudentsSubmissionStatusWithFiles(classId, exerciseId);
    const exercise = await exerciseService.getExerciseInfoForLecturer(exerciseId);

    // Use OS temp dir instead of public uploads folder
    tempDir = path.join(os.tmpdir(), `elearn-sub-${exerciseId}-${crypto.randomBytes(6).toString('hex')}`);
    fs.mkdirSync(tempDir, { recursive: true });

    for (const student of listOfStudentAndFiles) {
      const safeLogin = path.basename(String(student.login_id || 'student')).replace(/[^a-zA-Z0-9._-]/g, '_');
      const folderName = student.submitted_files ? safeLogin : `${safeLogin} (Chưa nộp bài)`;
      const studentDir = path.join(tempDir, folderName);
      fs.mkdirSync(studentDir, { recursive: true });

      if (student.submitted_files) {
        const files = student.submitted_files.split(',').filter(Boolean);
        for (const filePath of files) {
          const src = resolveSafeUploadPath(filePath);
          if (src && fs.existsSync(src)) {
            const rawBase = path.basename(src);
            const cleanName = rawBase.includes('-') ? rawBase.substring(rawBase.indexOf('-') + 1) : rawBase;
            fs.copyFileSync(src, path.join(studentDir, path.basename(cleanName)));
          }
        }
      }
    }

    zipPath = `${tempDir}.zip`;
    const output = fs.createWriteStream(zipPath);
    const archive = archiver('zip', { zlib: { level: 9 } });

    output.on('close', () => {
      res.download(zipPath, `submissions-${exercise?.name ?? exerciseId}.zip`, () => {
        cleanup();
      });
    });

    archive.on('error', () => {
      cleanup();
      if (!res.headersSent) {
        res.status(500).json({ success: false, error: 'Không thể nén tệp bài nộp' });
      }
    });

    archive.pipe(output);
    archive.directory(tempDir, false);
    await archive.finalize();
  } catch {
    cleanup();
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
  }
}

export async function submitExercise(req: Request, res: Response): Promise<void> {
  const files = (req.files as Express.Multer.File[]) || [];
  const cleanupUploaded = () =>
    Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => {})));

  try {
    const { userId } = req.user!;
    const exerciseId = p(req.params.exerciseId);
    const exercise = await exerciseService.getExerciseById(exerciseId);
    if (!exercise) {
      await cleanupUploaded();
      res.status(404).json({ success: false, error: 'Không tìm thấy bài tập' });
      return;
    }

    const canAccess = await classService.checkUserAccessToClass(userId, exercise.class_id);
    if (!canAccess) {
      await cleanupUploaded();
      res.status(403).json({ success: false, error: 'Bạn không thuộc lớp học của bài tập này' });
      return;
    }

    if (exercise.end_time && new Date() > new Date(exercise.end_time)) {
      await cleanupUploaded();
      res.status(403).json({ success: false, error: 'Đã quá hạn nộp bài tập này' });
      return;
    }

    const { submitted_exercise_id } = await exerciseService.getOrCreateSubmittedExercise(exerciseId, userId);
    const uploadedFiles = [];
    for (const file of files) {
      const fileName = `${userId}/${file.filename}`;
      const uploaded = await exerciseService.attachFileToSubmittedExercise(submitted_exercise_id, fileName);
      uploadedFiles.push(uploaded);
    }
    await exerciseService.markExerciseAsSubmitted(exerciseId, userId);
    const submissionStatus = await exerciseService.getExerciseInfoForStudent(exerciseId, userId);
    res.json({ success: true, data: { files: uploadedFiles, submissionStatus } } satisfies ApiResponse);
  } catch {
    await cleanupUploaded();
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function unsubmitExercise(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const exerciseId = p(req.params.exerciseId) || parseInt(String(req.body?.exerciseId ?? ''), 10);
    const exercise = await exerciseService.getExerciseById(exerciseId);
    if (!exercise) {
      res.status(404).json({ success: false, error: 'Không tìm thấy bài tập' });
      return;
    }

    const canAccess = await classService.checkUserAccessToClass(userId, exercise.class_id);
    if (!canAccess) {
      res.status(403).json({ success: false, error: 'Bạn không thuộc lớp học của bài tập này' });
      return;
    }

    if (exercise.end_time && new Date() > new Date(exercise.end_time)) {
      res.status(403).json({ success: false, error: 'Đã quá hạn nộp, không thể hủy bài nộp' });
      return;
    }

    const files = await exerciseService.getSubmittedExerciseFiles(exerciseId, userId);
    for (const { file_name } of files) {
      const safePath = resolveSafeUploadPath(file_name);
      if (safePath) {
        await fs.promises.unlink(safePath).catch(() => {});
      }
    }
    await exerciseService.unsubmitExercise(exerciseId, userId);
    res.json({ success: true, message: 'Hủy nộp bài thành công' } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function getSubmittedFiles(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const exerciseId = p(req.params.exerciseId);
    const exercise = await exerciseService.getExerciseById(exerciseId);
    if (!exercise) {
      res.status(404).json({ success: false, error: 'Không tìm thấy bài tập' });
      return;
    }

    const canAccess = await classService.checkUserAccessToClass(userId, exercise.class_id);
    if (!canAccess) {
      res.status(403).json({ success: false, error: 'Bạn không thuộc lớp học của bài tập này' });
      return;
    }

    const files = await exerciseService.getSubmittedExerciseFiles(exerciseId, userId);
    res.json({ success: true, data: files } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function deleteSubmittedFile(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const exerciseId = p(req.params.exerciseId) || parseInt(String(req.body?.exerciseId ?? ''), 10);
    const fileId = parseInt(String(req.body?.fileId ?? ''), 10);
    if (!fileId || Number.isNaN(fileId) || !exerciseId || Number.isNaN(exerciseId)) {
      res.status(400).json({ success: false, error: 'Thiếu thông tin tệp cần xóa' });
      return;
    }

    const exercise = await exerciseService.getExerciseById(exerciseId);
    if (!exercise) {
      res.status(404).json({ success: false, error: 'Không tìm thấy bài tập' });
      return;
    }
    if (exercise.end_time && new Date() > new Date(exercise.end_time)) {
      res.status(403).json({ success: false, error: 'Đã quá hạn nộp, không thể xóa tệp bài nộp' });
      return;
    }

    // Look up file record from DB (never trust req.body.fileName — prevents path traversal)
    const fileRecord = await exerciseService.getSubmittedExerciseFileById(fileId, userId, exerciseId);
    if (!fileRecord) {
      res.status(404).json({ success: false, error: 'Không tìm thấy tệp bài nộp' });
      return;
    }

    await exerciseService.deleteSubmittedExerciseFile(fileId, userId, exerciseId);
    const safePath = resolveSafeUploadPath(fileRecord.file_name);
    if (safePath) {
      await fs.promises.unlink(safePath).catch(() => {});
    }
    res.json({ success: true, message: 'Xóa file thành công' } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}
