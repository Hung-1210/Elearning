import { type BehaviorType } from './policy.js';
export interface BehaviorStat {
    type: BehaviorType;
    messageVi: string;
    count: number;
    totalDurationSec: number;
}
export declare const EVENT_TITLE_VI: Record<BehaviorType, string>;
/** Đúng dữ liệu cho card "Quay đầu TRÁI 5 lần · 23 giây" trong Nhật ký Vi phạm. */
export declare function getAttemptBehaviorStats(attemptId: number): Promise<BehaviorStat[]>;
/** Timeline cho biểu đồ thanh ngang theo thời gian làm bài (mục "Nhật ký Vi phạm"). */
export declare function getAttemptTimeline(attemptId: number): Promise<any[]>;
/** Danh sách vi phạm + thống kê thật từ DB cho trang Nhật ký Vi phạm. */
export declare function listExamViolations(examId: number, filters: {
    onlyFlagged?: boolean;
}): Promise<{
    exam: any;
    violations: {
        id: string;
        event_id: any;
        attempt_id: string;
        student_id: string;
        student_name: any;
        student_code: any;
        event_type: BehaviorType;
        event_label: string;
        severity: "info" | "warning" | "critical";
        timestamp: any;
        ended_at: any;
        duration_ms: any;
        duration_seconds: number;
        sample_count: any;
        review_status: "pending" | "confirmed_cheating" | "dismissed";
        review_note: any;
        evidence_id: any;
        details: {
            yaw: number | undefined;
            pitch: number | undefined;
            similarity: number | undefined;
            detected_object: string | undefined;
            confidence: number | undefined;
            inference_ms: any;
            model_versions: any;
            description: string;
        };
    }[];
    attempt_summaries: {
        attempt_id: string;
        raw_score: number;
        max_score: number;
        penalty_score: number;
        penalty_mode: any;
        final_score: number;
        review_verdict: any;
        review_note: any;
    }[];
    analytics: {
        total_events: number;
        active_events: number;
        pending_count: number;
        confirmed_cheating_count: number;
        dismissed_count: number;
        categories: {
            key: string;
            label: string;
            color: string;
            count: number;
            percentage: number;
            totalDurationSec: number;
        }[];
        timeline_buckets: {
            label: string;
            total: number;
            critical: number;
            warning: number;
            info: number;
        }[];
        ai_health: {
            total_frames: number;
            total_ai_errors: number;
        };
    };
}>;
/** Trạng thái tổng quan đầy đủ cho màn hình Giám sát Trực tiếp (Live Monitor). */
export declare function getLiveMonitorGrid(examId: number): Promise<{
    exam: {
        id: any;
        class_id: any;
        class_name: any;
        name: any;
        title: any;
        duration_minutes: any;
        start_time: any;
        end_time: any;
        status: any;
        total_enrolled: any;
        total_questions: any;
        proctoring_enabled: boolean;
        frame_interval_ms: number;
    };
    summary: {
        total_enrolled: any;
        in_progress_count: number;
        submitted_count: number;
        warning_count: number;
        ai_error_total: number;
    };
    candidates: {
        attempt_id: string;
        student_id: string;
        student_name: any;
        student_code: any;
        attempt_status: "in_progress" | "submitted";
        submit_reason: any;
        camera_active: boolean;
        camera_stale: boolean;
        has_snapshot: boolean;
        last_frame_at: any;
        status: "warning" | "critical" | "normal";
        violation_count: any;
        recent_critical_count: any;
        recent_any_count: any;
        last_violation_type: BehaviorType | null;
        last_violation_label: string | undefined;
        start_time: any;
        submitted_at: any;
        deadline_at: any;
        progress_answered: any;
        total_questions: any;
        frame_count: any;
        ai_error_count: any;
    }[];
    recent_events: {
        id: string;
        attempt_id: string;
        timestamp: any;
        student_name: any;
        student_code: any;
        type: any;
        severity: "info" | "warning" | "critical";
        message: string;
    }[];
}>;
//# sourceMappingURL=stats.service.d.ts.map