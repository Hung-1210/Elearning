import type { Server } from 'socket.io';
export declare function setMonitorIo(io: Server): void;
export declare function getMonitorIo(): Server | null;
export declare function registerMonitorNamespace(io: Server): import("socket.io").Namespace<import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, any>;
export interface ViolationBroadcastPayload {
    eventId?: number;
    attemptId: number;
    studentId: number;
    studentName: string;
    studentCode?: string;
    eventType: string;
    severity: string;
    messageVi: string;
    occurredAt: string;
    violationCount?: number;
}
/** Gọi từ ingestion.service sau khi có newlyConfirmed episode. */
export declare function broadcastViolation(io: Server | null, examId: number, payload: ViolationBroadcastPayload): void;
/** Cập nhật trạng thái lần làm bài (bắt đầu / đã nộp / tự động nộp / giảng viên thu bài). */
export declare function broadcastAttemptStatus(io: Server | null, examId: number, payload: {
    attemptId: number;
    status: string;
    submitReason?: string;
}): void;
/** Nhịp tim frame & tiến độ thật của thí sinh cho lưới Live Monitor. */
export declare function broadcastFrameHeartbeat(io: Server | null, examId: number, payload: {
    attemptId: number;
    lastFrameAt: string;
    progressAnswered: number;
    totalQuestions: number;
    faceCount: number | null;
    aiStatus: 'ok' | 'degraded';
}): void;
/** AI service lỗi/quá tải — để giảng viên biết dữ liệu giám sát đang không đầy đủ (KHÔNG phải vi phạm). */
export declare function broadcastAiStatus(io: Server | null, examId: number, payload: {
    attemptId: number;
    studentId: number;
    status: 'degraded' | 'ok';
    code: string;
    detail: string;
    at: string;
}): void;
export interface SupervisorNoticePayload {
    id: string;
    scope: 'broadcast' | 'direct';
    message: string;
    sentAt: string;
}
export declare function notifyExamStudentsBroadcast(examId: number, payload: SupervisorNoticePayload): void;
export declare function notifyStudentDirectWarning(attemptId: number, payload: SupervisorNoticePayload): void;
export declare function notifyStudentForceSubmitted(attemptId: number, reasonMessage: string): void;
//# sourceMappingURL=monitor.socket.d.ts.map