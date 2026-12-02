import { type SupervisorNoticePayload } from '../../sockets/monitor.socket.js';
/**
 * Trạng thái AI trả cho frontend — luôn phân biệt rõ:
 *  ok       : AI phân tích hợp lệ (có thể không có warning)
 *  degraded : AI lỗi/quá tải/thiếu model cho frame này => KHÔNG kết luận gì về thí sinh
 *  dropped  : frame bị bỏ vì frame trước của attempt vẫn đang xử lý (latest-frame)
 *  disabled : đề thi không bật giám sát
 */
export type AiStatus = 'ok' | 'degraded' | 'dropped' | 'disabled';
export declare const BROWSER_EVENT_TYPES: readonly ["tab_hidden", "window_blur", "fullscreen_exit", "camera_lost"];
export type BrowserEventType = (typeof BROWSER_EVENT_TYPES)[number];
export interface IngestionResult {
    warnings: Array<{
        type: string;
        severity: string;
        messageVi: string;
    }>;
    shouldAutoSubmit: boolean;
    aiStatus: AiStatus;
    aiError?: {
        code: string;
        message: string;
        modules?: string[];
    };
    requestId: string;
    inferenceMs?: number;
    /** Số vi phạm nghiêm trọng đã xác nhận / ngưỡng tự nộp — số liệu thật từ DB, FE không tự bịa. */
    violationSummary?: {
        criticalConfirmed: number;
        autoSubmitThreshold: number | null;
        totalConfirmed: number;
    };
    /** Thông báo mới nhất từ giám thị (fallback cho HTTP polling nếu socket tạm ngắt). */
    supervisorNotice?: SupervisorNoticePayload;
}
export declare function queueSupervisorNotice(attemptId: number, notice: SupervisorNoticePayload): void;
export declare function getIngestionMetrics(): {
    received: number;
    processed: number;
    dropped: number;
    aiDegraded: number;
    browserEvents: number;
    inFlight: number;
    aiLatencyMs: {
        p50: number | null;
        p95: number | null;
        p99: number | null;
    };
};
export declare function ingestFrame(attemptId: number, imageBuffer: Buffer, requestId: string): Promise<IngestionResult>;
/** Ghi nhận sự kiện trình duyệt (rời tab, mất focus, thoát fullscreen, mất camera) theo mô hình episode. */
export declare function ingestBrowserEvent(attemptId: number, eventType: BrowserEventType, active: boolean, requestId?: string): Promise<IngestionResult>;
//# sourceMappingURL=ingestion.service.d.ts.map