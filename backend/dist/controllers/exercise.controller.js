"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getExercisesByClass = getExercisesByClass;
exports.createExercise = createExercise;
exports.updateExercise = updateExercise;
exports.deleteExercise = deleteExercise;
exports.getExerciseForLecturer = getExerciseForLecturer;
exports.getSubmissionStatus = getSubmissionStatus;
exports.downloadSubmissions = downloadSubmissions;
exports.submitExercise = submitExercise;
exports.unsubmitExercise = unsubmitExercise;
exports.getSubmittedFiles = getSubmittedFiles;
exports.deleteSubmittedFile = deleteSubmittedFile;
const exerciseService = __importStar(require("../services/exercise.service.js"));
const classService = __importStar(require("../services/class.service.js"));
const documentService = __importStar(require("../services/document.service.js"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const os_1 = __importDefault(require("os"));
const node_crypto_1 = __importDefault(require("node:crypto"));
const archiver_1 = __importDefault(require("archiver"));
const UPLOADS_DIR = path_1.default.resolve(process.cwd(), 'uploads');
const p = (v) => parseInt(Array.isArray(v) ? v[0] : v, 10);
function resolveSafeUploadPath(relPath) {
    const resolved = path_1.default.resolve(UPLOADS_DIR, relPath);
    if (!resolved.startsWith(UPLOADS_DIR + path_1.default.sep))
        return null;
    return resolved;
}
function parseAttachFileIds(raw) {
    if (!raw)
        return [];
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed))
        return [];
    return parsed.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0);
}
async function getExercisesByClass(req, res) {
    try {
        const classId = p(req.params.classId);
        const { userId, isLecturer } = req.user;
        const exercises = await exerciseService.getAllExercisesForClass(classId, userId, isLecturer);
        res.json({ success: true, data: exercises });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function createExercise(req, res) {
    try {
        const { userId } = req.user;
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
        let fileIds = [];
        try {
            fileIds = parseAttachFileIds(attachFileIds);
        }
        catch {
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
        const exercise = await exerciseService.createExercise(classIdNum, startTime, endTime, String(name ?? '').trim(), String(description ?? ''));
        for (const docId of fileIds) {
            await exerciseService.attachFileToExercise(exercise.id, docId);
        }
        const fullExercise = await exerciseService.getExerciseInfoForLecturer(exercise.id);
        const attachFiles = await exerciseService.getAttachFilesOfExercise(exercise.id);
        res.status(201).json({ success: true, data: { ...fullExercise, attachFiles } });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function updateExercise(req, res) {
    try {
        const { userId } = req.user;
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
        let fileIds = [];
        try {
            fileIds = parseAttachFileIds(attachFileIds);
        }
        catch {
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
        res.json({ success: true, data: { ...fullExercise, attachFiles } });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function deleteExercise(req, res) {
    try {
        const { userId } = req.user;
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
        await Promise.all(submittedFiles.map(({ file_name }) => {
            const safePath = resolveSafeUploadPath(file_name);
            return safePath ? fs_1.default.promises.unlink(safePath).catch(() => { }) : Promise.resolve();
        }));
        await exerciseService.deleteExercise(exerciseId);
        res.json({ success: true, message: 'Xóa bài tập thành công' });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function getExerciseForLecturer(req, res) {
    try {
        const { userId } = req.user;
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
        res.json({ success: true, data: { ...exercise, attachFiles } });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function getSubmissionStatus(req, res) {
    try {
        const classId = p(req.params.classId);
        const exerciseId = p(req.params.exerciseId);
        const existing = await exerciseService.getExerciseById(exerciseId);
        if (!existing || existing.class_id !== classId) {
            res.status(404).json({ success: false, error: 'Không tìm thấy bài tập trong lớp này' });
            return;
        }
        const students = await exerciseService.getStudentsSubmissionStatus(classId, exerciseId);
        res.json({ success: true, data: students });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function downloadSubmissions(req, res) {
    let tempDir = '';
    let zipPath = '';
    const cleanup = () => {
        if (tempDir)
            fs_1.default.rmSync(tempDir, { recursive: true, force: true });
        if (zipPath && fs_1.default.existsSync(zipPath)) {
            try {
                fs_1.default.unlinkSync(zipPath);
            }
            catch { }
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
        tempDir = path_1.default.join(os_1.default.tmpdir(), `elearn-sub-${exerciseId}-${node_crypto_1.default.randomBytes(6).toString('hex')}`);
        fs_1.default.mkdirSync(tempDir, { recursive: true });
        for (const student of listOfStudentAndFiles) {
            const safeLogin = path_1.default.basename(String(student.login_id || 'student')).replace(/[^a-zA-Z0-9._-]/g, '_');
            const folderName = student.submitted_files ? safeLogin : `${safeLogin} (Chưa nộp bài)`;
            const studentDir = path_1.default.join(tempDir, folderName);
            fs_1.default.mkdirSync(studentDir, { recursive: true });
            if (student.submitted_files) {
                const files = student.submitted_files.split(',').filter(Boolean);
                for (const filePath of files) {
                    const src = resolveSafeUploadPath(filePath);
                    if (src && fs_1.default.existsSync(src)) {
                        const rawBase = path_1.default.basename(src);
                        const cleanName = rawBase.includes('-') ? rawBase.substring(rawBase.indexOf('-') + 1) : rawBase;
                        fs_1.default.copyFileSync(src, path_1.default.join(studentDir, path_1.default.basename(cleanName)));
                    }
                }
            }
        }
        zipPath = `${tempDir}.zip`;
        const output = fs_1.default.createWriteStream(zipPath);
        const archive = (0, archiver_1.default)('zip', { zlib: { level: 9 } });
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
    }
    catch {
        cleanup();
        if (!res.headersSent) {
            res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
        }
    }
}
async function submitExercise(req, res) {
    const files = req.files || [];
    const cleanupUploaded = () => Promise.all(files.map((f) => fs_1.default.promises.unlink(f.path).catch(() => { })));
    try {
        const { userId } = req.user;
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
        res.json({ success: true, data: { files: uploadedFiles, submissionStatus } });
    }
    catch {
        await cleanupUploaded();
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function unsubmitExercise(req, res) {
    try {
        const { userId } = req.user;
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
                await fs_1.default.promises.unlink(safePath).catch(() => { });
            }
        }
        await exerciseService.unsubmitExercise(exerciseId, userId);
        res.json({ success: true, message: 'Hủy nộp bài thành công' });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function getSubmittedFiles(req, res) {
    try {
        const { userId } = req.user;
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
        res.json({ success: true, data: files });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function deleteSubmittedFile(req, res) {
    try {
        const { userId } = req.user;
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
            await fs_1.default.promises.unlink(safePath).catch(() => { });
        }
        res.json({ success: true, message: 'Xóa file thành công' });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
//# sourceMappingURL=exercise.controller.js.map