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
// src/routes/exam.routes.ts
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const node_crypto_1 = require("node:crypto");
const http_error_js_1 = require("../utils/http-error.js");
const proctoring_access_middleware_js_1 = require("../middleware/proctoring-access.middleware.js");
const examService = __importStar(require("../services/exam/exam.service.js"));
const attemptService = __importStar(require("../services/exam/attempt.service.js"));
const gradingService = __importStar(require("../services/exam/grading.service.js"));
const exportService = __importStar(require("../services/exam/export.service.js"));
const statsService = __importStar(require("../services/proctoring/stats.service.js"));
const face_profile_service_js_1 = require("../services/face-profile.service.js");
const ingestion_service_js_1 = require("../services/proctoring/ingestion.service.js");
const ai_client_js_1 = require("../services/proctoring/ai-client.js");
const storage_js_1 = require("../services/proctoring/storage.js");
const policy_js_1 = require("../services/proctoring/policy.js");
const visibility_js_1 = require("../services/exam/visibility.js");
const monitor_socket_js_1 = require("../sockets/monitor.socket.js");
const database_js_1 = require("../config/database.js");
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
const class_access_middleware_js_1 = require("../middleware/class-access.middleware.js");
const upload = (0, multer_1.default)({ storage: multer_1.default.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const router = (0, express_1.Router)();
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
// ---------------------------------------------------------------------------
// Rate limiter nhẹ theo cửa sổ trượt (bảo vệ endpoint AI & nhạy cảm)
// ---------------------------------------------------------------------------
const rateBuckets = new Map();
function rateLimit(opts) {
    return (req, res, next) => {
        const k = opts.key(req);
        const now = Date.now();
        const cutoff = now - opts.windowMs;
        const prev = (rateBuckets.get(k) ?? []).filter((t) => t > cutoff);
        if (prev.length >= opts.max) {
            res.status(429).json({ success: false, error: 'Thao tác quá nhanh, vui lòng thử lại sau giây lát.' });
            return;
        }
        prev.push(now);
        rateBuckets.set(k, prev);
        next();
    };
}
async function ensureBankQuestionOwnership(questionId, lecturerId) {
    const owns = await (0, database_js_1.queryOne)(`SELECT 1 FROM bank_questions bq
       JOIN classes c ON c.id = bq.class_id
      WHERE bq.id = $1 AND (c.lecturer_id = $2
        OR EXISTS (SELECT 1 FROM class_collaborators cc WHERE cc.class_id = c.id AND cc.lecturer_id = $2))`, [questionId, lecturerId]);
    if (!owns)
        throw new http_error_js_1.HttpError(403, 'Bạn không có quyền chỉnh sửa câu hỏi này');
}
// ===========================================================================
// NGÂN HÀNG CÂU HỎI — /api/classes/:classId/question-bank
// ===========================================================================
router.get('/classes/:classId/question-bank', auth_middleware_js_1.requireLogin, class_access_middleware_js_1.requireClassMembership, async (req, res) => {
    try {
        const rows = await examService.listBankQuestions(Number(req.params.classId), {
            chapter: req.query.chapter,
            difficulty: req.query.difficulty,
            questionType: req.query.type,
            source: req.query.source,
        });
        ok(res, rows);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/classes/:classId/question-bank', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, class_access_middleware_js_1.requireClassOwnership, async (req, res) => {
    try {
        const row = await examService.createBankQuestion(Number(req.params.classId), req.user.userId, req.body);
        ok(res, row, 201);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/classes/:classId/question-bank/import', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, class_access_middleware_js_1.requireClassOwnership, rateLimit({ windowMs: 60_000, max: 15, key: (req) => `qb-import:${req.user?.userId}` }), async (req, res) => {
    try {
        const items = Array.isArray(req.body) ? req.body : req.body?.questions;
        const result = await examService.importBankQuestions(Number(req.params.classId), req.user.userId, items);
        ok(res, result, 201);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.put('/question-bank/:id', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const qId = Number(req.params.id);
        await ensureBankQuestionOwnership(qId, req.user.userId);
        ok(res, await examService.updateBankQuestion(qId, req.body));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.delete('/question-bank/:id', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const qId = Number(req.params.id);
        await ensureBankQuestionOwnership(qId, req.user.userId);
        await examService.deleteBankQuestion(qId);
        ok(res, { deleted: true });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
// ===========================================================================
// PRESET GIÁM SÁT & TEST CAMERA THẬT TRONG WIZARD
// ===========================================================================
router.get('/proctoring-presets', auth_middleware_js_1.requireLogin, (_req, res) => ok(res, policy_js_1.EXAM_PRESETS));
router.post('/proctoring/test-frame', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, rateLimit({ windowMs: 60_000, max: 30, key: (req) => `test-frame:${req.user?.userId}` }), upload.single('frame'), async (req, res) => {
    try {
        if (!req.file)
            throw new http_error_js_1.HttpError(400, 'Thiếu frame ảnh');
        const requestId = (0, node_crypto_1.randomUUID)();
        res.setHeader('X-Request-Id', requestId);
        const analysis = await (0, ai_client_js_1.analyzeFrame)({
            imageBuffer: req.file.buffer,
            referenceEmbedding: null,
            run: {
                face: true,
                headPose: true,
                gaze: req.body?.trackGaze === 'true' || req.body?.trackGaze === true,
                objects: true,
                identity: false,
            },
            requestId,
        });
        ok(res, analysis);
    }
    catch (err) {
        if (err instanceof ai_client_js_1.AiServiceError) {
            return res.status(503).json({
                success: false,
                error: `AI chưa sẵn sàng (${err.code}): ${err.message}`,
                code: err.code,
            });
        }
        (0, http_error_js_1.sendError)(res, err);
    }
});
// ===========================================================================
// ĐỀ THI (GIẢNG VIÊN) — /api/classes/:classId/exams
// ===========================================================================
router.get('/classes/:classId/exams', auth_middleware_js_1.requireLogin, class_access_middleware_js_1.requireClassMembership, async (req, res) => {
    try {
        ok(res, await examService.listExamsForClass(Number(req.params.classId)));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/classes/:classId/exams', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, class_access_middleware_js_1.requireClassOwnership, async (req, res) => {
    try {
        ok(res, await examService.createExam(Number(req.params.classId), req.user.userId, req.body), 201);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/exams/:examId', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        ok(res, await examService.getExamForTeacher(Number(req.params.examId)));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/exams/:examId/student', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, proctoring_access_middleware_js_1.requireEnrolledInExamClass, async (req, res) => {
    try {
        const [exam, student, faceProfile] = await Promise.all([
            examService.getExamForStudent(Number(req.params.examId)),
            (0, database_js_1.queryOne)(`SELECT u.name, COALESCE(ul.login_id, '') AS login_id
           FROM users u
           LEFT JOIN user_login_id ul ON ul.user_id = u.id
          WHERE u.id = $1`, [req.user.userId]),
            (0, face_profile_service_js_1.getMyFaceProfile)(req.user.userId).catch(() => null),
        ]);
        ok(res, {
            exam,
            student: student ?? { name: '', login_id: '' },
            faceProfile,
        });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.put('/exams/:examId', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        ok(res, await examService.updateExam(Number(req.params.examId), req.body));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/exams/:examId/publish', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        ok(res, await examService.publishExam(Number(req.params.examId)));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/exams/:examId/close', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        ok(res, await examService.closeExam(Number(req.params.examId)));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.delete('/exams/:examId', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        await examService.deleteExam(Number(req.params.examId));
        ok(res, { deleted: true });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.put('/exams/:examId/proctoring-settings', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        ok(res, await examService.updateProctoringSettings(Number(req.params.examId), req.body));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
// --- Câu hỏi trong đề ---
router.post('/exams/:examId/questions/from-bank', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        ok(res, await examService.addQuestionsFromBank(Number(req.params.examId), req.body.bankQuestionIds), 201);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/exams/:examId/questions', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        ok(res, await examService.addManualQuestion(Number(req.params.examId), req.body), 201);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.put('/exams/:examId/questions/reorder', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        await examService.reorderQuestions(Number(req.params.examId), req.body.orderedQuestionIds);
        ok(res, { reordered: true });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.delete('/exams/:examId/questions/:questionId', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        await examService.removeExamQuestion(Number(req.params.examId), Number(req.params.questionId));
        ok(res, { deleted: true });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
// ===========================================================================
// GIÁM SÁT TRỰC TIẾP + NHẬT KÝ VI PHẠM + CHẤM ĐIỂM (GIẢNG VIÊN)
// ===========================================================================
router.get('/exams/:examId/monitor/live', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        ok(res, await statsService.getLiveMonitorGrid(Number(req.params.examId)));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/exams/:examId/monitor/broadcast', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        const examId = Number(req.params.examId);
        const message = String(req.body?.message ?? '').trim();
        if (!message)
            throw new http_error_js_1.HttpError(400, 'Nội dung thông báo không được để trống');
        const notice = { id: (0, node_crypto_1.randomUUID)(), scope: 'broadcast', message, sentAt: new Date().toISOString() };
        const activeAttempts = await (0, database_js_1.query)(`SELECT id FROM exam_attempts WHERE exam_id = $1 AND status = 'in_progress'`, [examId]);
        for (const a of activeAttempts)
            (0, ingestion_service_js_1.queueSupervisorNotice)(a.id, notice);
        (0, monitor_socket_js_1.notifyExamStudentsBroadcast)(examId, notice);
        ok(res, { sent: true, recipients: activeAttempts.length, notice });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/attempts/:attemptId/monitor/warn', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireAttemptExamOwnership, async (req, res) => {
    try {
        const attemptId = Number(req.params.attemptId);
        const message = String(req.body?.message ?? '').trim();
        if (!message)
            throw new http_error_js_1.HttpError(400, 'Nội dung nhắc nhở không được để trống');
        const notice = { id: (0, node_crypto_1.randomUUID)(), scope: 'direct', message, sentAt: new Date().toISOString() };
        (0, ingestion_service_js_1.queueSupervisorNotice)(attemptId, notice);
        (0, monitor_socket_js_1.notifyStudentDirectWarning)(attemptId, notice);
        ok(res, { sent: true, notice });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/attempts/:attemptId/force-submit', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireAttemptExamOwnership, async (req, res) => {
    try {
        const attemptId = Number(req.params.attemptId);
        const reasonMessage = String(req.body?.reason ?? 'Giám thị đã thu bài thi do vi phạm quy chế phòng thi.').trim();
        const submitted = await attemptService.submitAttempt(attemptId, 'lecturer');
        (0, monitor_socket_js_1.notifyStudentForceSubmitted)(attemptId, reasonMessage);
        ok(res, { submitted: true, attempt: submitted });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/attempts/:attemptId/live-snapshot', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireAttemptExamOwnership, async (req, res) => {
    try {
        const attemptId = Number(req.params.attemptId);
        const att = await (0, database_js_1.queryOne)('SELECT reference_photo_path FROM exam_attempts WHERE id = $1', [attemptId]);
        const buf = await (0, storage_js_1.readLatestAttemptFrame)(attemptId, att?.reference_photo_path);
        if (!buf)
            return res.status(404).json({ success: false, error: 'Chưa có hình ảnh camera' });
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'private, no-store');
        res.send(buf);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/exams/:examId/violations', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        ok(res, await statsService.listExamViolations(Number(req.params.examId), { onlyFlagged: req.query.onlyFlagged === 'true' }));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/exams/:examId/violations/export', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, rateLimit({ windowMs: 60_000, max: 20, key: (req) => `export-viol:${req.user?.userId}` }), async (req, res) => {
    try {
        const fmt = req.query.format === 'csv' ? 'csv' : 'xlsx';
        const file = await exportService.buildViolationsExport(Number(req.params.examId), fmt);
        res.setHeader('Content-Type', file.contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
        res.setHeader('Cache-Control', 'private, no-store');
        res.send(file.buffer);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/attempts/:attemptId/behavior-stats', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireAttemptExamOwnership, async (req, res) => {
    try {
        ok(res, await statsService.getAttemptBehaviorStats(Number(req.params.attemptId)));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/attempts/:attemptId/timeline', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireAttemptExamOwnership, async (req, res) => {
    try {
        ok(res, await statsService.getAttemptTimeline(Number(req.params.attemptId)));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
/** Review từng sự kiện vi phạm — giảng viên phải là chủ/collaborator của lớp chứa đề thi đó. */
const REVIEW_STATUSES = ['pending', 'confirmed_cheating', 'dismissed'];
router.put('/proctoring-events/:eventId/review', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const rawStatus = req.body?.status === 'confirmed' ? 'confirmed_cheating' : req.body?.status;
        const note = req.body?.note;
        if (!REVIEW_STATUSES.includes(rawStatus))
            throw new http_error_js_1.HttpError(400, 'Trạng thái review không hợp lệ');
        const owns = await (0, database_js_1.queryOne)(`SELECT 1 FROM proctoring_events pe
         JOIN exam_attempts a ON a.id = pe.attempt_id
         JOIN exams e ON e.id = a.exam_id
         JOIN classes c ON c.id = e.class_id
        WHERE pe.id = $1 AND (c.lecturer_id = $2
          OR EXISTS (SELECT 1 FROM class_collaborators cc WHERE cc.class_id = c.id AND cc.lecturer_id = $2))`, [req.params.eventId, req.user.userId]);
        if (!owns)
            throw new http_error_js_1.HttpError(403, 'Bạn không có quyền review sự kiện này');
        await (0, database_js_1.query)(`UPDATE proctoring_events
          SET review_status = $2, review_note = $3, reviewed_by = $4, reviewed_at = NOW()
        WHERE id = $1`, [req.params.eventId, rawStatus, note ?? null, req.user.userId]);
        ok(res, { updated: true, review_status: rawStatus });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
/** Review kết luận tổng thể attempt + cơ chế trừ điểm vi phạm linh hoạt */
const ATTEMPT_VERDICTS = ['unreviewed', 'clean', 'suspected', 'confirmed_cheating'];
const PENALTY_MODES = ['none', 'percent_25', 'percent_50', 'zero', 'custom'];
router.put('/attempts/:attemptId/review', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireAttemptExamOwnership, async (req, res) => {
    try {
        await gradingService.ensureGradingAuditSchema();
        const rawVerdict = req.body?.verdict;
        const verdict = rawVerdict === 'suspicious'
            ? 'suspected'
            : rawVerdict === 'cheating'
                ? 'confirmed_cheating'
                : rawVerdict;
        const note = req.body?.note;
        if (!ATTEMPT_VERDICTS.includes(verdict))
            throw new http_error_js_1.HttpError(400, 'Kết luận review không hợp lệ');
        const attemptRow = await (0, database_js_1.queryOne)('SELECT total_score, max_score FROM exam_attempts WHERE id = $1', [req.params.attemptId]);
        if (!attemptRow)
            throw new http_error_js_1.HttpError(404, 'Không tìm thấy bài thi');
        const rawScore = Number(attemptRow.total_score ?? 0);
        const maxScore = Number(attemptRow.max_score ?? 0);
        let penaltyMode = 'none';
        let penaltyScore = 0;
        if (verdict === 'confirmed_cheating' || verdict === 'suspected') {
            const requestedMode = (req.body?.penaltyMode ?? req.body?.penalty_mode ?? 'none');
            if (!PENALTY_MODES.includes(requestedMode)) {
                throw new http_error_js_1.HttpError(400, 'Chế độ trừ điểm vi phạm không hợp lệ');
            }
            penaltyMode = requestedMode;
            const customVal = req.body?.penaltyScore ?? req.body?.penalty_score;
            if (penaltyMode === 'custom') {
                const numericCustom = Number(customVal);
                const upperLimit = Math.max(rawScore, maxScore, 0);
                if (!Number.isFinite(numericCustom) || numericCustom < 0) {
                    throw new http_error_js_1.HttpError(400, 'Số điểm trừ tùy chỉnh phải là số không âm');
                }
                if (upperLimit > 0 && numericCustom > upperLimit) {
                    throw new http_error_js_1.HttpError(400, `Số điểm trừ không được vượt quá ${upperLimit} điểm`);
                }
            }
            penaltyScore = gradingService.resolvePenaltyScore(rawScore, penaltyMode, Number(customVal));
        }
        await (0, database_js_1.query)(`UPDATE exam_attempts
          SET review_verdict = $2,
              review_note = $3,
              penalty_mode = $4,
              penalty_score = $5,
              reviewed_by = $6,
              reviewed_at = NOW()
        WHERE id = $1`, [req.params.attemptId, verdict, note ?? null, penaltyMode, penaltyScore, req.user.userId]);
        const finalScore = gradingService.computeFinalScore(rawScore, penaltyScore);
        ok(res, {
            updated: true,
            verdict,
            raw_score: rawScore,
            penalty_mode: penaltyMode,
            penalty_score: penaltyScore,
            final_score: finalScore,
        });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
/** Stream ảnh bằng chứng — chỉ giảng viên có quyền trên đề thi chứa attempt (ảnh khuôn mặt là dữ liệu nhạy cảm). */
router.get('/attempts/:attemptId/evidence/:evidenceId', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireAttemptExamOwnership, async (req, res) => {
    try {
        const ev = await (0, database_js_1.queryOne)('SELECT file_path FROM proctoring_evidence WHERE id = $1 AND attempt_id = $2 AND deleted_at IS NULL', [req.params.evidenceId, req.params.attemptId]);
        if (!ev)
            return res.status(404).json({ success: false, error: 'Không tìm thấy ảnh' });
        const buf = await (0, storage_js_1.readEvidenceImage)(ev.file_path);
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'private, no-store');
        res.send(buf);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
/** Trạng thái AI cho giảng viên: AI chưa chạy / thiếu model / sẵn sàng + số liệu ingestion thật. */
router.get('/proctoring/ai-status', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (_req, res) => {
    try {
        ok(res, { readiness: await (0, ai_client_js_1.aiReadiness)(), ingestion: (0, ingestion_service_js_1.getIngestionMetrics)() });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/exams/:examId/grading', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, async (req, res) => {
    try {
        ok(res, await gradingService.listAttemptsForGrading(Number(req.params.examId)));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/exams/:examId/grading/export', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireExamOwnership, rateLimit({ windowMs: 60_000, max: 20, key: (req) => `export-grade:${req.user?.userId}` }), async (req, res) => {
    try {
        const fmt = req.query.format === 'csv' ? 'csv' : 'xlsx';
        const file = await exportService.buildGradingExport(Number(req.params.examId), fmt);
        res.setHeader('Content-Type', file.contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
        res.setHeader('Cache-Control', 'private, no-store');
        res.send(file.buffer);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/attempts/:attemptId/grading', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireAttemptExamOwnership, async (req, res) => {
    try {
        ok(res, await gradingService.getAttemptForGrading(Number(req.params.attemptId)));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.put('/attempts/:attemptId/grading', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireAttemptExamOwnership, async (req, res) => {
    try {
        const updated = await gradingService.gradeAttemptBatch(Number(req.params.attemptId), req.user.userId, req.body.grades);
        ok(res, updated);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.put('/attempts/:attemptId/grading/:questionId', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, proctoring_access_middleware_js_1.requireAttemptExamOwnership, async (req, res) => {
    try {
        await gradingService.gradeEssayAnswer(Number(req.params.attemptId), Number(req.params.questionId), req.user.userId, Number(req.body.score), req.body.comment);
        ok(res, { graded: true });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
// ===========================================================================
// PHÍA HỌC SINH
// ===========================================================================
router.get('/classes/:classId/exams/student', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, class_access_middleware_js_1.requireClassMembership, async (req, res) => {
    try {
        const exams = await examService.listExamsForClass(Number(req.params.classId));
        const studentId = req.user.userId;
        const examIds = exams.map((e) => e.id);
        const attempts = examIds.length
            ? await (0, database_js_1.query)(`SELECT ea.id, ea.exam_id, ea.student_id, ea.attempt_no, ea.status, ea.submit_reason,
                  ea.started_at, ea.deadline_at, ea.submitted_at, ea.total_score, ea.max_score, ea.grading_status,
                  (SELECT COUNT(*) FROM proctoring_events pe
                    WHERE pe.attempt_id = ea.id AND pe.is_confirmed = TRUE)::int AS violation_count
             FROM exam_attempts ea
            WHERE ea.student_id = $1 AND ea.exam_id = ANY($2)
            ORDER BY ea.attempt_no DESC`, [studentId, examIds])
            : [];
        const now = new Date();
        const result = exams.filter((e) => e.status !== 'draft').map((e) => ({
            ...e,
            myAttempts: attempts
                .filter((a) => a.exam_id === e.id)
                .map((a) => {
                const vis = (0, visibility_js_1.computeStudentResultVisibility)({
                    attemptStatus: a.status,
                    resultVisibility: e.result_visibility,
                    allowReview: e.allow_review,
                    examEndTime: e.end_time,
                    now,
                });
                return {
                    ...a,
                    resultVisible: vis.canSeeScore,
                    total_score: vis.canSeeScore ? a.total_score : null,
                };
            }),
        }));
        ok(res, result);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/exams/:examId/precheck', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, proctoring_access_middleware_js_1.requireEnrolledInExamClass, rateLimit({ windowMs: 60_000, max: 15, key: (req) => `precheck:${req.user?.userId}:${req.params.examId}` }), upload.single('image'), async (req, res) => {
    try {
        if (!req.file)
            throw new http_error_js_1.HttpError(400, 'Thiếu ảnh');
        ok(res, await attemptService.createPrecheckSession(Number(req.params.examId), req.user.userId, req.file.buffer), 201);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/exams/:examId/attempts', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, proctoring_access_middleware_js_1.requireEnrolledInExamClass, rateLimit({ windowMs: 60_000, max: 12, key: (req) => `start-attempt:${req.user?.userId}:${req.params.examId}` }), async (req, res) => {
    try {
        ok(res, await attemptService.startAttempt(Number(req.params.examId), req.user.userId, req.body?.precheckId), 201);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/attempts/:attemptId', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, proctoring_access_middleware_js_1.requireAttemptOwner, async (req, res) => {
    try {
        ok(res, await attemptService.getAttemptForStudent(database_js_1.pool, Number(req.params.attemptId)));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.put('/attempts/:attemptId/answers/:questionId', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, proctoring_access_middleware_js_1.requireAttemptOwner, async (req, res) => {
    try {
        await attemptService.saveAnswer(Number(req.params.attemptId), Number(req.params.questionId), req.body);
        ok(res, { saved: true });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/attempts/:attemptId/answers/:questionId/file', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, proctoring_access_middleware_js_1.requireAttemptOwner, rateLimit({ windowMs: 60_000, max: 20, key: (req) => `ans-file:${req.params.attemptId}` }), upload.single('file'), async (req, res) => {
    try {
        if (!req.file)
            throw new http_error_js_1.HttpError(400, 'Vui lòng chọn tệp cần tải lên');
        const result = await attemptService.uploadAnswerFile(Number(req.params.attemptId), Number(req.params.questionId), req.file);
        ok(res, result, 201);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/attempts/:attemptId/answers/:questionId/file', auth_middleware_js_1.requireLogin, async (req, res) => {
    try {
        const { buffer, fileName } = await attemptService.getAnswerFileForDownload(Number(req.params.attemptId), Number(req.params.questionId), req.user);
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`);
        res.setHeader('Cache-Control', 'private, no-store');
        res.send(buffer);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/attempts/:attemptId/submit', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, proctoring_access_middleware_js_1.requireAttemptOwner, async (req, res) => {
    try {
        ok(res, await attemptService.submitAttempt(Number(req.params.attemptId), 'manual'));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
/** Ghi nhận sự kiện trình duyệt (tab_hidden, window_blur, fullscreen_exit, camera_lost). */
router.post('/attempts/:attemptId/events', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, proctoring_access_middleware_js_1.requireAttemptOwner, rateLimit({ windowMs: 60_000, max: 60, key: (req) => `events:${req.params.attemptId}` }), async (req, res) => {
    try {
        const eventType = String(req.body?.eventType ?? '');
        const active = req.body?.active !== false;
        const requestId = (0, node_crypto_1.randomUUID)();
        res.setHeader('X-Request-Id', requestId);
        ok(res, await (0, ingestion_service_js_1.ingestBrowserEvent)(Number(req.params.attemptId), eventType, active, requestId));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
/** Ingestion frame giám sát. requestId (correlation ID) sinh ở đây, đi suốt Node → AI → DB (ai_payload). */
router.post('/attempts/:attemptId/frames', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, proctoring_access_middleware_js_1.requireAttemptOwner, rateLimit({ windowMs: 60_000, max: 60, key: (req) => `frames:${req.params.attemptId}` }), upload.single('frame'), async (req, res) => {
    try {
        if (!req.file)
            throw new http_error_js_1.HttpError(400, 'Thiếu frame');
        const requestId = (0, node_crypto_1.randomUUID)();
        res.setHeader('X-Request-Id', requestId);
        ok(res, await (0, ingestion_service_js_1.ingestFrame)(Number(req.params.attemptId), req.file.buffer, requestId));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
exports.default = router;
//# sourceMappingURL=exam.routes.js.map