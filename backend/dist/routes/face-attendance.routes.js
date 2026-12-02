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
// src/routes/face-attendance.routes.ts
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const http_error_js_1 = require("../utils/http-error.js");
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
const class_access_middleware_js_1 = require("../middleware/class-access.middleware.js");
const security_middleware_js_1 = require("../middleware/security.middleware.js");
const faceProfileService = __importStar(require("../services/face-profile.service.js"));
const attendanceService = __importStar(require("../services/attendance.service.js"));
const upload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: 8 * 1024 * 1024, files: 4 },
});
const router = (0, express_1.Router)();
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
// Rate limiter có dọn bộ nhớ định kỳ cho các endpoint gọi AI
function rateLimit(opts) {
    return (0, security_middleware_js_1.createRateLimiter)({
        windowMs: opts.windowMs,
        max: opts.max,
        keyGenerator: opts.key,
    });
}
// ===========================================================================
// 1. HỒ SƠ KHUÔN MẶT SINH VIÊN (/api/face-profile/...)
// ===========================================================================
router.get('/face-profile/me', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, async (req, res) => {
    try {
        ok(res, await faceProfileService.getMyFaceProfile(req.user.userId));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/face-profile/validate-step', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, rateLimit({ windowMs: 60_000, max: 30, key: (req) => `fp-val:${req.user?.userId}` }), upload.single('photo'), async (req, res) => {
    try {
        if (!req.file)
            throw new http_error_js_1.HttpError(400, 'Thiếu ảnh khuôn mặt cần kiểm tra');
        const stepNo = Number(req.body?.stepNo || 1);
        ok(res, await faceProfileService.validateEnrollmentStep(req.file.buffer, stepNo));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/face-profile/enroll', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, rateLimit({ windowMs: 60_000, max: 10, key: (req) => `fp-enroll:${req.user?.userId}` }), upload.array('photos', 4), async (req, res) => {
    try {
        const files = req.files || [];
        const consented = req.body?.consented === true ||
            req.body?.consented === 'true' ||
            req.body?.consented === '1';
        const buffers = files.map((f) => f.buffer);
        const profile = await faceProfileService.enrollFaceProfile(req.user.userId, buffers, consented);
        ok(res, profile, 201);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.delete('/face-profile/me', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, async (req, res) => {
    try {
        ok(res, await faceProfileService.deleteMyFaceProfile(req.user.userId));
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/face-profile/me/photos/:step', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, async (req, res) => {
    try {
        const stepNo = Number(req.params.step);
        const buf = await faceProfileService.getMyFaceProfilePhoto(req.user.userId, stepNo);
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'private, no-store');
        res.send(buf);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
// ===========================================================================
// 2. GIẢNG VIÊN DUYỆT ẢNH ĐĂNG KÝ (/api/classes/:classId/face-profiles & /api/face-profiles/...)
// ===========================================================================
router.get('/classes/:classId/face-profiles', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, class_access_middleware_js_1.requireClassOwnership, async (req, res) => {
    try {
        const result = await faceProfileService.listClassFaceProfiles(Number(req.params.classId), {
            status: req.query.status,
            search: req.query.search,
        });
        ok(res, result);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/face-profiles/:userId/photos/:step', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const buf = await faceProfileService.getStudentFaceProfilePhotoForLecturer(req.user.userId, Number(req.params.userId), Number(req.params.step));
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'private, no-store');
        res.send(buf);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.put('/face-profiles/review-bulk', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const result = await faceProfileService.reviewBulkStudentFaceProfiles(req.user.userId, {
            userIds: req.body?.userIds,
            action: req.body?.action,
            reason: req.body?.reason,
        });
        ok(res, result);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.put('/face-profiles/:userId/review', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const result = await faceProfileService.reviewStudentFaceProfile(req.user.userId, Number(req.params.userId), {
            action: req.body?.action,
            reason: req.body?.reason,
        });
        ok(res, result);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
// ===========================================================================
// 3. ĐIỂM DANH KHUÔN MẶT TRONG PHÒNG HỌC (/api/meetings/:id/attendance & /api/attendance/...)
// ===========================================================================
router.get('/meetings/:id/attendance/overview', auth_middleware_js_1.requireLogin, async (req, res) => {
    try {
        const classId = req.query.classId ? Number(req.query.classId) : undefined;
        const overview = await attendanceService.getMeetingAttendanceOverview(req.user.userId, Boolean(req.user.isLecturer), String(req.params.id), classId);
        ok(res, overview);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/meetings/:id/attendance/start', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const session = await attendanceService.startAttendanceSession(req.user.userId, String(req.params.id), {
            classId: req.body?.classId ? Number(req.body.classId) : undefined,
            mode: req.body?.mode,
            windowSec: req.body?.windowSec,
            strictness: req.body?.strictness,
            threshold: req.body?.threshold,
            intervalMin: req.body?.intervalMin,
            maxRounds: req.body?.maxRounds,
            passRatio: req.body?.passRatio,
        });
        ok(res, session, 201);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/attendance/:sessionId/check', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireStudent, rateLimit({
    windowMs: 60_000,
    max: 20,
    key: (req) => `att-check:${req.user?.userId}:${req.params.sessionId}`,
}), upload.single('frame'), async (req, res) => {
    try {
        if (!req.file)
            throw new http_error_js_1.HttpError(400, 'Thiếu khung hình camera để điểm danh');
        const result = await attendanceService.checkStudentAttendance(Number(req.params.sessionId), req.user.userId, req.file.buffer);
        ok(res, result);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/attendance/:sessionId/end', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const result = await attendanceService.endAttendanceSession(req.user.userId, Number(req.params.sessionId));
        ok(res, result);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/attendance/:sessionId/next-round', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const result = await attendanceService.startNextPeriodicRound(Number(req.params.sessionId), req.user.userId);
        ok(res, result);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.post('/attendance/:sessionId/remind', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const result = await attendanceService.sendAttendanceReminder(req.user.userId, Number(req.params.sessionId));
        ok(res, result);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.put('/attendance/:sessionId/records/:studentId', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const result = await attendanceService.overrideAttendanceRecord(req.user.userId, Number(req.params.sessionId), Number(req.params.studentId), {
            status: req.body?.status,
            reason: req.body?.reason,
            roundNo: req.body?.roundNo ? Number(req.body.roundNo) : undefined,
        });
        ok(res, result);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/attendance/:sessionId', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const details = await attendanceService.getAttendanceSessionDetails(Number(req.params.sessionId));
        await attendanceService.ensureLecturerClassAccess(req.user.userId, details.classId);
        ok(res, details);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/attendance/:sessionId/export', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, rateLimit({ windowMs: 60_000, max: 20, key: (req) => `att-export:${req.user?.userId}` }), async (req, res) => {
    try {
        const fmt = req.query.format === 'csv' ? 'csv' : 'xlsx';
        const file = await attendanceService.exportAttendanceSession(req.user.userId, Number(req.params.sessionId), fmt);
        res.setHeader('Content-Type', file.contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
        res.setHeader('Cache-Control', 'private, no-store');
        res.send(file.buffer);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
router.get('/attendance/:sessionId/evidence/:studentId', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const roundNo = req.query.roundNo ? Number(req.query.roundNo) : undefined;
        const buf = await attendanceService.getAttendanceEvidenceForLecturer(req.user.userId, Number(req.params.sessionId), Number(req.params.studentId), roundNo);
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'private, no-store');
        res.send(buf);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, err);
    }
});
exports.default = router;
//# sourceMappingURL=face-attendance.routes.js.map