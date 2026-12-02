"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
const database_js_1 = require("../config/database.js");
const router = (0, express_1.Router)();
const UPLOADS_DIR = path_1.default.resolve(process.cwd(), 'uploads');
// Extensions safe to preview inline in browser (never HTML/SVG/JS!)
const INLINE_PREVIEW_EXTS = new Set([
    '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.txt', '.mp4', '.webm', '.mp3', '.wav',
]);
/**
 * Authenticated file download/preview endpoint replacing public static `/uploads`.
 * Checks DB ownership/class membership before serving any uploaded document or submission.
 */
router.get('/view', auth_middleware_js_1.requireLogin, async (req, res) => {
    try {
        const rawFile = String(req.query.file ?? '').trim();
        if (!rawFile || rawFile.includes('\0')) {
            res.status(400).json({ success: false, error: 'Đường dẫn tệp không hợp lệ' });
            return;
        }
        // Normalize slashes and guard against path traversal
        const normalizedRel = rawFile.replace(/\\/g, '/').replace(/^\/+/, '');
        const absPath = path_1.default.resolve(UPLOADS_DIR, normalizedRel);
        if (!absPath.startsWith(UPLOADS_DIR + path_1.default.sep)) {
            res.status(400).json({ success: false, error: 'Đường dẫn tệp không hợp lệ' });
            return;
        }
        const { userId, isLecturer } = req.user;
        // 1. Check if file is a lecturer document (in `docs`)
        const docRow = await (0, database_js_1.queryOne)(`SELECT d.id, dc.lecturer_id
       FROM docs d
       JOIN doc_categories dc ON d.doc_category_id = dc.id
       WHERE d.file_name = $1`, [normalizedRel]);
        let authorized = false;
        if (docRow) {
            if (docRow.lecturer_id === userId) {
                authorized = true;
            }
            else if (isLecturer) {
                // Collaborator on a class where this doc is attached
                const collabAccess = await (0, database_js_1.queryOne)(`SELECT 1
           FROM class_collaborators cc
           WHERE cc.lecturer_id = $1 AND (
             EXISTS (SELECT 1 FROM class_attach_files caf WHERE caf.class_id = cc.class_id AND caf.doc_id = $2)
             OR EXISTS (
               SELECT 1 FROM exercise_attach_files eaf
               JOIN exercises e ON e.id = eaf.exercise_id
               WHERE e.class_id = cc.class_id AND eaf.doc_id = $2
             )
           )`, [userId, docRow.id]);
                authorized = !!collabAccess;
            }
            else {
                // Student enrolled in a class where this doc is attached to class or exercise
                const studentAccess = await (0, database_js_1.queryOne)(`SELECT 1
           FROM classes_n_students cns
           WHERE cns.student_id = $1 AND (
             EXISTS (SELECT 1 FROM class_attach_files caf WHERE caf.class_id = cns.class_id AND caf.doc_id = $2)
             OR EXISTS (
               SELECT 1 FROM exercise_attach_files eaf
               JOIN exercises e ON e.id = eaf.exercise_id
               WHERE e.class_id = cns.class_id AND eaf.doc_id = $2
             )
           )`, [userId, docRow.id]);
                authorized = !!studentAccess;
            }
        }
        else {
            // 2. Check if file is a student exercise submission (in `submitted_exercise_attach_file`)
            const subRow = await (0, database_js_1.queryOne)(`SELECT se.student_id, e.class_id
         FROM submitted_exercise_attach_file seaf
         JOIN submitted_exercises se ON se.id = seaf.submitted_exercises_id
         JOIN exercises e ON e.id = se.exercise_id
         WHERE seaf.file_name = $1`, [normalizedRel]);
            if (subRow) {
                if (subRow.student_id === userId) {
                    authorized = true;
                }
                else if (isLecturer) {
                    const ownsClass = await (0, database_js_1.queryOne)(`SELECT 1 FROM classes c
             WHERE c.id = $1 AND (
               c.lecturer_id = $2
               OR EXISTS (SELECT 1 FROM class_collaborators cc WHERE cc.class_id = c.id AND cc.lecturer_id = $2)
             )`, [subRow.class_id, userId]);
                    authorized = !!ownsClass;
                }
            }
        }
        if (!authorized) {
            res.status(403).json({ success: false, error: 'Bạn không có quyền truy cập tệp này' });
            return;
        }
        if (!fs_1.default.existsSync(absPath)) {
            res.status(404).json({ success: false, error: 'Không tìm thấy tệp trên máy chủ' });
            return;
        }
        const baseName = path_1.default.basename(absPath);
        const displayName = baseName.includes('-')
            ? baseName.substring(baseName.indexOf('-') + 1)
            : baseName;
        const ext = path_1.default.extname(displayName).toLowerCase();
        const disposition = INLINE_PREVIEW_EXTS.has(ext) ? 'inline' : 'attachment';
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', ext === '.pdf'
            ? "default-src 'none'; object-src 'self'; frame-ancestors 'self'"
            : "sandbox; default-src 'none'");
        res.setHeader('Cache-Control', 'private, max-age=300');
        res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(displayName)}`);
        res.sendFile(absPath);
    }
    catch {
        res.status(500).json({ success: false, error: 'Không thể tải tệp' });
    }
});
exports.default = router;
//# sourceMappingURL=file.routes.js.map