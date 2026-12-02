export type Severity = 'info' | 'warning' | 'critical';
export type BehaviorType = 'head_turn_left' | 'head_turn_right' | 'head_pitch_up' | 'head_pitch_down' | 'gaze_left' | 'gaze_right' | 'gaze_up' | 'gaze_down' | 'no_face' | 'multiple_faces' | 'identity_mismatch' | 'object_cell_phone' | 'object_book' | 'object_laptop' | 'object_tv' | 'object_headphone' | 'extra_person' | 'tab_hidden' | 'window_blur' | 'fullscreen_exit' | 'camera_lost';
export interface BehaviorMeta {
    severity: Severity;
    /** Số mẫu liên tiếp tối thiểu để xác nhận (lọc nhiễu 1 frame). */
    minSamples: number;
    messageVi: string;
}
export declare const BEHAVIOR_META: Record<BehaviorType, BehaviorMeta>;
export declare const SIGN: {
    headYawPositive: "left" | "right";
    headPitchPositive: "up" | "down";
    gazeYawPositive: "left" | "right";
    gazePitchPositive: "up" | "down";
};
export type Sensitivity = 'relaxed' | 'normal' | 'strict' | 'custom';
export type ViolationAction = 'log_only' | 'warn_and_log' | 'auto_submit';
export interface ProctoringSettings {
    enabled: boolean;
    verifyIdentity: boolean;
    detectIdentitySwap: boolean;
    requireFaceProfile?: boolean;
    identityRecheckIntervalSec: number;
    identityThreshold: number;
    detectNoFace: boolean;
    noFaceGraceSec: number;
    detectMultipleFaces: boolean;
    trackHeadPose: boolean;
    headSensitivity: Sensitivity;
    headYawThresholdDeg: number;
    headPitchThresholdDeg: number;
    headMinDurationMs: number;
    trackGaze: boolean;
    gazeSensitivity: Sensitivity;
    gazeYawThresholdDeg: number;
    gazePitchThresholdDeg: number;
    gazeMinDurationMs: number;
    detectPhone: boolean;
    detectDocument: boolean;
    detectSecondaryScreen: boolean;
    detectHeadphone: boolean;
    detectExtraPerson: boolean;
    objectConfThreshold: number;
    detectTabSwitch: boolean;
    violationAction: ViolationAction;
    autoSubmitAfterViolations: number;
    frameIntervalMs: number;
    evidenceRetentionDays: number;
}
export declare const HEAD_PRESETS: {
    readonly relaxed: {
        readonly headYawThresholdDeg: 45;
        readonly headPitchThresholdDeg: 30;
        readonly headMinDurationMs: 3000;
    };
    readonly normal: {
        readonly headYawThresholdDeg: 35;
        readonly headPitchThresholdDeg: 25;
        readonly headMinDurationMs: 2000;
    };
    readonly strict: {
        readonly headYawThresholdDeg: 25;
        readonly headPitchThresholdDeg: 18;
        readonly headMinDurationMs: 1000;
    };
};
export declare const GAZE_PRESETS: {
    readonly relaxed: {
        readonly gazeYawThresholdDeg: 26;
        readonly gazePitchThresholdDeg: 30;
        readonly gazeMinDurationMs: 2500;
    };
    readonly normal: {
        readonly gazeYawThresholdDeg: 20;
        readonly gazePitchThresholdDeg: 26;
        readonly gazeMinDurationMs: 1500;
    };
    readonly strict: {
        readonly gazeYawThresholdDeg: 16;
        readonly gazePitchThresholdDeg: 22;
        readonly gazeMinDurationMs: 1000;
    };
};
/** Preset tổng (nút "Nhẹ nhàng / Cân bằng / Nghiêm ngặt" ở đầu Bước 3). FE lấy qua API, không hardcode. */
export declare const EXAM_PRESETS: Record<'relaxed' | 'balanced' | 'strict', Partial<ProctoringSettings>>;
export declare const DEFAULT_SETTINGS: ProctoringSettings;
/**
 * Chuẩn hóa input từ FE trước khi ghi DB: điền ngưỡng số từ preset (nếu sensitivity != custom),
 * ánh xạ tên mức nhạy cũ (low/medium/high -> relaxed/normal/strict) và ép mọi giá trị vào
 * khoảng hợp lệ (khớp 100% CHECK constraint trong 002_exam_module.sql).
 */
export declare function resolveProctoringSettings(input: Partial<ProctoringSettings>): ProctoringSettings;
export type BBox = [number, number, number, number];
/**
 * Trạng thái từng module của AI (contract `proctoring.analyze.v2`):
 *  ok            : chạy xong, có số liệu
 *  not_requested : Node không yêu cầu module này ở frame này
 *  no_face       : cần khuôn mặt nhưng không thấy (KHÔNG phải lỗi AI)
 *  unavailable   : model không load được
 *  error         : module lỗi khi chạy
 *  skipped_face_unavailable : bị bỏ qua vì face detector lỗi
 */
export type AiModuleStatus = 'ok' | 'not_requested' | 'no_face' | 'unavailable' | 'error' | 'skipped_face_unavailable';
export interface AiAnalysis {
    requestId: string;
    moduleStatus: {
        face: AiModuleStatus;
        identity: AiModuleStatus;
        headPose: AiModuleStatus;
        gaze: AiModuleStatus;
        objects: AiModuleStatus;
    };
    moduleErrors: Record<string, string>;
    /** null = KHÔNG BIẾT (face detector không chạy/lỗi). 0 = chạy xong và không thấy mặt. */
    faceCount: number | null;
    /** Khuôn mặt chính = lớn nhất. null nếu không có mặt hoặc detector face không chạy. */
    primary: null | {
        bbox: BBox;
        similarity: number | null;
        headPose: {
            yaw: number;
            pitch: number;
            roll: number;
        } | null;
        gaze: {
            pitch: number;
            yaw: number;
        } | null;
    };
    objects: Array<{
        cls: string;
        conf: number;
        bbox: BBox;
    }>;
    inferenceStartedAt: string;
    completedAt: string;
    inferenceMs: number;
    modelVersions: Record<string, string | null>;
    timingsMs: Record<string, number>;
}
/** Module nào được yêu cầu mà không ra kết quả hợp lệ (unavailable/error) => AI degraded. */
export declare function degradedModules(a: AiAnalysis, run: RunFlags): string[];
/** Detector nào thực sự được yêu cầu chạy ở frame này (chỉ chạy cái cần => tiết kiệm GPU/CPU). */
export interface RunFlags {
    face: boolean;
    headPose: boolean;
    gaze: boolean;
    objects: boolean;
    identity: boolean;
}
export declare function buildRunFlags(s: ProctoringSettings, hasReference: boolean, identityCheckDue: boolean, objectDue?: boolean): RunFlags;
export interface BehaviorSample {
    type: BehaviorType;
    active: boolean;
    severity: Severity;
    minSamples: number;
    minDurationMs: number;
    /** Độ nặng của mẫu (càng lớn càng nặng): |góc|, độ tin cậy, hoặc (1 - similarity). */
    value?: number;
}
/**
 * Chuyển kết quả AI thành các mẫu hành vi.
 * QUY TẮC "unknown": nếu không đủ dữ kiện (detector không chạy, hoặc không có mặt nên không có góc)
 * thì KHÔNG phát mẫu cho hành vi đó — episode đang mở sẽ được giữ nguyên/hết hạn theo timeout,
 * thay vì bị đóng nhầm.
 */
export declare function evaluateAnalysis(a: AiAnalysis, s: ProctoringSettings, run: RunFlags): BehaviorSample[];
/** Ngưỡng khoảng trống frame (ms) coi là mất camera. */
export declare function cameraGapThresholdMs(s: ProctoringSettings): number;
//# sourceMappingURL=policy.d.ts.map