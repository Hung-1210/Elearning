"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setMonitorIo = setMonitorIo;
exports.getMonitorIo = getMonitorIo;
exports.registerMonitorNamespace = registerMonitorNamespace;
exports.broadcastViolation = broadcastViolation;
exports.broadcastAttemptStatus = broadcastAttemptStatus;
exports.broadcastFrameHeartbeat = broadcastFrameHeartbeat;
exports.broadcastAiStatus = broadcastAiStatus;
exports.notifyExamStudentsBroadcast = notifyExamStudentsBroadcast;
exports.notifyStudentDirectWarning = notifyStudentDirectWarning;
exports.notifyStudentForceSubmitted = notifyStudentForceSubmitted;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const database_js_1 = require("../config/database.js");
let monitorIoInstance = null;
function setMonitorIo(io) {
    monitorIoInstance = io;
}
function getMonitorIo() {
    return monitorIoInstance;
}
function registerMonitorNamespace(io) {
    setMonitorIo(io);
    const nsp = io.of('/monitor');
    nsp.use((socket, next) => {
        try {
            const token = socket.handshake.auth?.token;
            if (!token)
                return next(new Error('Thiếu token xác thực'));
            const payload = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
            if (!payload.isLecturer)
                return next(new Error('Chỉ giảng viên được phép giám sát'));
            socket.data.userId = payload.userId;
            next();
        }
        catch {
            next(new Error('Token không hợp lệ'));
        }
    });
    nsp.on('connection', (socket) => {
        socket.on('join-exam', async (rawExamId, ack) => {
            const examId = typeof rawExamId === 'object' ? Number(rawExamId?.examId ?? rawExamId?.exam_id) : Number(rawExamId);
            if (!Number.isFinite(examId) || examId <= 0)
                return ack?.(false, 'Mã đề thi không hợp lệ');
            const lecturerId = socket.data.userId;
            const owns = await (0, database_js_1.queryOne)(`SELECT 1 FROM exams e JOIN classes c ON c.id = e.class_id
          WHERE e.id = $1 AND (c.lecturer_id = $2
            OR EXISTS (SELECT 1 FROM class_collaborators cc WHERE cc.class_id = c.id AND cc.lecturer_id = $2))`, [examId, lecturerId]);
            if (!owns)
                return ack?.(false, 'Không có quyền giám sát đề thi này');
            socket.join(`exam:${examId}`);
            ack?.(true);
        });
        socket.on('leave-exam', (examId) => socket.leave(`exam:${Number(examId)}`));
    });
    // Namespace dành riêng cho thí sinh đang làm bài (nhận nhắc nhở / thông báo toàn phòng / thu bài tức thời)
    const studentNsp = io.of('/exam-session');
    studentNsp.use((socket, next) => {
        try {
            const token = socket.handshake.auth?.token;
            if (!token)
                return next(new Error('Thiếu token xác thực'));
            const payload = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
            if (payload.isLecturer)
                return next(new Error('Phiên này chỉ dành cho thí sinh'));
            socket.data.userId = payload.userId;
            next();
        }
        catch {
            next(new Error('Token không hợp lệ'));
        }
    });
    studentNsp.on('connection', (socket) => {
        socket.on('join-attempt', async (rawAttemptId, ack) => {
            const attemptId = Number(rawAttemptId);
            if (!Number.isFinite(attemptId) || attemptId <= 0)
                return ack?.(false, 'Mã lần làm bài không hợp lệ');
            const studentId = socket.data.userId;
            const attempt = await (0, database_js_1.queryOne)('SELECT exam_id, status FROM exam_attempts WHERE id = $1 AND student_id = $2', [attemptId, studentId]);
            if (!attempt)
                return ack?.(false, 'Không có quyền truy cập lần làm bài này');
            socket.join(`attempt:${attemptId}`);
            socket.join(`exam-students:${attempt.exam_id}`);
            ack?.(true);
        });
    });
    return nsp;
}
/** Gọi từ ingestion.service sau khi có newlyConfirmed episode. */
function broadcastViolation(io, examId, payload) {
    const targetIo = io ?? monitorIoInstance;
    targetIo?.of('/monitor').to(`exam:${examId}`).emit('violation', payload);
}
/** Cập nhật trạng thái lần làm bài (bắt đầu / đã nộp / tự động nộp / giảng viên thu bài). */
function broadcastAttemptStatus(io, examId, payload) {
    const targetIo = io ?? monitorIoInstance;
    targetIo?.of('/monitor').to(`exam:${examId}`).emit('attempt-status', payload);
}
/** Nhịp tim frame & tiến độ thật của thí sinh cho lưới Live Monitor. */
function broadcastFrameHeartbeat(io, examId, payload) {
    const targetIo = io ?? monitorIoInstance;
    targetIo?.of('/monitor').to(`exam:${examId}`).emit('frame-heartbeat', payload);
}
/** AI service lỗi/quá tải — để giảng viên biết dữ liệu giám sát đang không đầy đủ (KHÔNG phải vi phạm). */
function broadcastAiStatus(io, examId, payload) {
    const targetIo = io ?? monitorIoInstance;
    targetIo?.of('/monitor').to(`exam:${examId}`).emit('ai-status', payload);
}
function notifyExamStudentsBroadcast(examId, payload) {
    monitorIoInstance?.of('/exam-session').to(`exam-students:${examId}`).emit('supervisor-notice', payload);
}
function notifyStudentDirectWarning(attemptId, payload) {
    monitorIoInstance?.of('/exam-session').to(`attempt:${attemptId}`).emit('supervisor-notice', payload);
}
function notifyStudentForceSubmitted(attemptId, reasonMessage) {
    monitorIoInstance?.of('/exam-session').to(`attempt:${attemptId}`).emit('force-submitted', {
        attemptId,
        message: reasonMessage,
        submittedAt: new Date().toISOString(),
    });
}
//# sourceMappingURL=monitor.socket.js.map