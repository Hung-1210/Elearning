"use strict";
// src/services/proctoring/storage.ts
// QUAN TRỌNG: Ảnh bằng chứng chứa khuôn mặt là dữ liệu nhạy cảm,
// KHÔNG được đặt trong `uploads/` — dùng thư mục riêng `private-uploads/` SIBLING với
// `uploads/`, KHÔNG mount qua express.static. Chỉ truy cập qua route có requireLogin +
// kiểm tra quyền.
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ALLOWED_ANSWER_EXTENSIONS = exports.MAX_ANSWER_FILE_BYTES = exports.ATTENDANCE_DIR = exports.FACE_PROFILES_DIR = exports.ANSWER_FILES_DIR = exports.PROCTORING_DIR = void 0;
exports.saveEvidenceImage = saveEvidenceImage;
exports.readEvidenceImage = readEvidenceImage;
exports.deleteEvidenceImage = deleteEvidenceImage;
exports.saveLatestAttemptFrame = saveLatestAttemptFrame;
exports.readLatestAttemptFrame = readLatestAttemptFrame;
exports.deleteLatestAttemptFrame = deleteLatestAttemptFrame;
exports.sanitizeAnswerFileName = sanitizeAnswerFileName;
exports.extractOriginalAnswerFileName = extractOriginalAnswerFileName;
exports.saveAttemptAnswerFile = saveAttemptAnswerFile;
exports.readAttemptAnswerFile = readAttemptAnswerFile;
exports.deleteAttemptAnswerFile = deleteAttemptAnswerFile;
exports.saveFaceProfilePhoto = saveFaceProfilePhoto;
exports.deleteUserFaceProfileDir = deleteUserFaceProfileDir;
exports.saveAttendanceEvidence = saveAttendanceEvidence;
const promises_1 = __importDefault(require("node:fs/promises"));
const node_path_1 = __importDefault(require("node:path"));
const node_crypto_1 = require("node:crypto");
const PRIVATE_ROOT = node_path_1.default.join(process.cwd(), 'private-uploads');
exports.PROCTORING_DIR = 'proctoring';
exports.ANSWER_FILES_DIR = 'answer-files';
exports.FACE_PROFILES_DIR = 'face-profiles';
exports.ATTENDANCE_DIR = 'attendance';
exports.MAX_ANSWER_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
exports.ALLOWED_ANSWER_EXTENSIONS = new Set([
    '.pdf', '.doc', '.docx', '.txt', '.md', '.rtf', '.csv', '.json', '.xml',
    '.sql', '.py', '.ipynb', '.js', '.ts', '.tsx', '.jsx', '.java', '.c',
    '.cpp', '.cc', '.h', '.hpp', '.cs', '.go', '.rs', '.php', '.rb', '.html',
    '.css', '.zip', '.rar', '.7z', '.tar', '.gz', '.png', '.jpg', '.jpeg',
]);
/** Ghi buffer ảnh, trả về path TƯƠNG ĐỐI để lưu vào cột proctoring_evidence.file_path. */
async function saveEvidenceImage(attemptId, buffer) {
    const relDir = node_path_1.default.join(exports.PROCTORING_DIR, String(attemptId));
    const absDir = node_path_1.default.join(PRIVATE_ROOT, relDir);
    await promises_1.default.mkdir(absDir, { recursive: true });
    const fileName = `${Date.now()}-${(0, node_crypto_1.randomUUID)()}.jpg`;
    const relPath = node_path_1.default.join(relDir, fileName);
    await promises_1.default.writeFile(node_path_1.default.join(PRIVATE_ROOT, relPath), buffer);
    return relPath.split(node_path_1.default.sep).join('/'); // luôn lưu DB dạng posix path
}
/** Đọc lại file theo path tương đối đã lưu trong DB, có chống path traversal. */
async function readEvidenceImage(relPath) {
    const safeRel = node_path_1.default.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
    const absPath = node_path_1.default.join(PRIVATE_ROOT, safeRel);
    if (!absPath.startsWith(PRIVATE_ROOT)) {
        throw new Error('Đường dẫn không hợp lệ');
    }
    return promises_1.default.readFile(absPath);
}
async function deleteEvidenceImage(relPath) {
    const safeRel = node_path_1.default.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
    const absPath = node_path_1.default.join(PRIVATE_ROOT, safeRel);
    if (!absPath.startsWith(PRIVATE_ROOT))
        return;
    await promises_1.default.rm(absPath, { force: true });
}
/** Ghi đè ảnh mới nhất của attempt (1 file duy nhất `latest.jpg` / attempt) cho màn Live Monitor. */
async function saveLatestAttemptFrame(attemptId, buffer) {
    const relDir = node_path_1.default.join(exports.PROCTORING_DIR, String(attemptId));
    const absDir = node_path_1.default.join(PRIVATE_ROOT, relDir);
    await promises_1.default.mkdir(absDir, { recursive: true });
    const relPath = node_path_1.default.join(relDir, 'latest.jpg');
    await promises_1.default.writeFile(node_path_1.default.join(PRIVATE_ROOT, relPath), buffer);
    return relPath.split(node_path_1.default.sep).join('/');
}
/** Đọc ảnh mới nhất của attempt (nếu chưa có thì thử ảnh tham chiếu lúc pre-check). */
async function readLatestAttemptFrame(attemptId, fallbackRelPath) {
    const latestRel = node_path_1.default.join(exports.PROCTORING_DIR, String(attemptId), 'latest.jpg');
    try {
        return await readEvidenceImage(latestRel);
    }
    catch {
        if (!fallbackRelPath)
            return null;
        try {
            return await readEvidenceImage(fallbackRelPath);
        }
        catch {
            return null;
        }
    }
}
/** Xóa ảnh snapshot tạm `latest.jpg` của attempt sau khi ca thi đã đóng hoặc hết hạn. */
async function deleteLatestAttemptFrame(attemptId) {
    const latestRel = node_path_1.default.join(exports.PROCTORING_DIR, String(attemptId), 'latest.jpg');
    await deleteEvidenceImage(latestRel);
}
/** Làm sạch tên file đính kèm bài làm và kiểm tra đuôi file hợp lệ. */
function sanitizeAnswerFileName(originalName) {
    const base = node_path_1.default.basename(String(originalName || '').trim());
    const ext = node_path_1.default.extname(base).toLowerCase();
    if (!ext || !exports.ALLOWED_ANSWER_EXTENSIONS.has(ext)) {
        throw new Error(`Định dạng tệp "${ext || '(không rõ)'}" không được hỗ trợ. Chỉ chấp nhận: ${Array.from(exports.ALLOWED_ANSWER_EXTENSIONS).join(', ')}`);
    }
    const stem = base
        .slice(0, Math.max(1, base.length - ext.length))
        .normalize('NFC')
        .replace(/[^a-zA-Z0-9_\-. \u00C0-\u024F\u1E00-\u1EFF]/g, '_')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .slice(0, 80) || 'submission';
    return { safeName: `${stem}${ext}`, ext };
}
/** Trích xuất tên file hiển thị thân thiện từ relPath đã lưu trong DB. */
function extractOriginalAnswerFileName(relPath) {
    const base = node_path_1.default.posix.basename(String(relPath || '').replace(/\\/g, '/'));
    const sepIdx = base.indexOf('__');
    return sepIdx >= 0 && sepIdx + 2 < base.length ? base.slice(sepIdx + 2) : base;
}
/** Lưu file bài làm cho câu hỏi `file_upload` vào `private-uploads/answer-files/<attemptId>/...`. */
async function saveAttemptAnswerFile(attemptId, questionId, originalName, buffer) {
    if (!buffer || buffer.length === 0) {
        throw new Error('Tệp tải lên đang rỗng');
    }
    if (buffer.length > exports.MAX_ANSWER_FILE_BYTES) {
        throw new Error('Dung lượng tệp vượt quá giới hạn 10 MB');
    }
    const { safeName } = sanitizeAnswerFileName(originalName);
    const relDir = node_path_1.default.join(exports.ANSWER_FILES_DIR, String(attemptId));
    const absDir = node_path_1.default.join(PRIVATE_ROOT, relDir);
    await promises_1.default.mkdir(absDir, { recursive: true });
    const storedName = `q${questionId}-${Date.now()}-${(0, node_crypto_1.randomUUID)().slice(0, 8)}__${safeName}`;
    const relPath = node_path_1.default.join(relDir, storedName);
    await promises_1.default.writeFile(node_path_1.default.join(PRIVATE_ROOT, relPath), buffer);
    return {
        relPath: relPath.split(node_path_1.default.sep).join('/'),
        fileName: safeName,
        sizeBytes: buffer.length,
    };
}
/** Đọc file bài làm từ `private-uploads/answer-files/...`, có chống path traversal. */
async function readAttemptAnswerFile(relPath) {
    const safeRel = node_path_1.default.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
    const answerRoot = node_path_1.default.join(PRIVATE_ROOT, exports.ANSWER_FILES_DIR);
    const absPath = node_path_1.default.join(PRIVATE_ROOT, safeRel);
    if (!absPath.startsWith(answerRoot)) {
        throw new Error('Đường dẫn tệp bài làm không hợp lệ');
    }
    const buffer = await promises_1.default.readFile(absPath);
    return {
        buffer,
        fileName: extractOriginalAnswerFileName(relPath),
    };
}
/** Xóa file bài làm cũ khi sinh viên tải lên file thay thế. */
async function deleteAttemptAnswerFile(relPath) {
    if (!relPath)
        return;
    const safeRel = node_path_1.default.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
    const answerRoot = node_path_1.default.join(PRIVATE_ROOT, exports.ANSWER_FILES_DIR);
    const absPath = node_path_1.default.join(PRIVATE_ROOT, safeRel);
    if (!absPath.startsWith(answerRoot))
        return;
    await promises_1.default.rm(absPath, { force: true });
}
/** Lưu 1 trong 4 ảnh đăng ký hồ sơ khuôn mặt vào `private-uploads/face-profiles/<userId>/`. */
async function saveFaceProfilePhoto(userId, stepNo, buffer) {
    const relDir = node_path_1.default.join(exports.FACE_PROFILES_DIR, String(userId));
    const absDir = node_path_1.default.join(PRIVATE_ROOT, relDir);
    await promises_1.default.mkdir(absDir, { recursive: true });
    const fileName = `step-${stepNo}-${Date.now()}-${(0, node_crypto_1.randomUUID)().slice(0, 8)}.jpg`;
    const relPath = node_path_1.default.join(relDir, fileName);
    await promises_1.default.writeFile(node_path_1.default.join(PRIVATE_ROOT, relPath), buffer);
    return relPath.split(node_path_1.default.sep).join('/');
}
/** Xóa toàn bộ thư mục ảnh hồ sơ khuôn mặt của một người dùng. */
async function deleteUserFaceProfileDir(userId) {
    const absDir = node_path_1.default.join(PRIVATE_ROOT, exports.FACE_PROFILES_DIR, String(userId));
    if (!absDir.startsWith(node_path_1.default.join(PRIVATE_ROOT, exports.FACE_PROFILES_DIR)))
        return;
    await promises_1.default.rm(absDir, { recursive: true, force: true });
}
/** Lưu ảnh bằng chứng khi điểm danh khuôn mặt không khớp (`mismatch`). */
async function saveAttendanceEvidence(sessionId, roundNo, studentId, buffer) {
    const relDir = node_path_1.default.join(exports.ATTENDANCE_DIR, String(sessionId));
    const absDir = node_path_1.default.join(PRIVATE_ROOT, relDir);
    await promises_1.default.mkdir(absDir, { recursive: true });
    const fileName = `r${roundNo}-u${studentId}-${Date.now()}-${(0, node_crypto_1.randomUUID)().slice(0, 8)}.jpg`;
    const relPath = node_path_1.default.join(relDir, fileName);
    await promises_1.default.writeFile(node_path_1.default.join(PRIVATE_ROOT, relPath), buffer);
    return relPath.split(node_path_1.default.sep).join('/');
}
//# sourceMappingURL=storage.js.map