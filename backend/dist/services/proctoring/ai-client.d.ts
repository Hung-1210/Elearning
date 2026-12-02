import type { AiAnalysis, RunFlags } from './policy.js';
export declare const EXPECTED_SCHEMA = "proctoring.analyze.v2";
export type AiErrorCode = 'AI_UNREACHABLE' | 'AI_TIMEOUT' | 'AI_BUSY' | 'AI_MODEL_UNAVAILABLE' | 'AI_BAD_RESPONSE' | 'AI_SCHEMA_MISMATCH' | 'AI_CIRCUIT_OPEN' | 'AI_REJECTED';
export declare class AiServiceError extends Error {
    code: AiErrorCode;
    requestId?: string | undefined;
    cause?: unknown | undefined;
    constructor(code: AiErrorCode, message: string, requestId?: string | undefined, cause?: unknown | undefined);
}
/** Lỗi nghiệp vụ từ AI do ảnh đầu vào (không phải AI hỏng): NO_FACE, MULTIPLE_FACES... */
export declare class AiInputError extends Error {
    code: string;
    requestId?: string | undefined;
    constructor(code: string, message: string, requestId?: string | undefined);
}
/** Chỉ dùng cho contract test để mô phỏng HTTP/timeout của AI service mà không cần mở cổng mạng. */
export declare function setFetchImplForTest(fn: typeof fetch | null): void;
export declare function resetBreakerForTest(): void;
export declare function getBreakerState(): {
    failures: number;
    open: boolean;
    openUntil: number;
};
interface RawModule {
    status: string;
    [k: string]: any;
}
interface AnalyzeRawResponse {
    schema_version: string;
    request_id: string | null;
    inference_started_at: string;
    completed_at: string;
    inference_ms: number;
    modules: Record<string, RawModule>;
    model_versions: Record<string, string | null>;
    timings_ms: Record<string, number>;
}
export declare function parseAnalyzeResponse(raw: AnalyzeRawResponse, requestId: string): AiAnalysis;
/**
 * Gửi 1 frame JPEG + reference embedding (nếu cần check identity) tới AI service.
 * `requestId` đi qua header X-Request-Id => trace được browser → Node → AI → DB.
 */
export declare function analyzeFrame(params: {
    imageBuffer: Buffer;
    referenceEmbedding: number[] | null;
    run: RunFlags;
    requestId?: string;
}): Promise<AiAnalysis>;
/** Đăng ký khuôn mặt tham chiếu (Pre-check). Ném AiInputError nếu ảnh không đạt, AiServiceError nếu AI hỏng. */
export declare function registerFace(imageBuffer: Buffer, requestId?: string): Promise<{
    embedding: number[];
    modelVersions: Record<string, string | null>;
    faceScore: number | null;
}>;
export interface AiReadiness {
    state: 'ready' | 'not_ready' | 'unreachable';
    models?: Record<string, {
        status: string;
        version: string | null;
        error: string | null;
    }>;
    breaker: ReturnType<typeof getBreakerState>;
    detail?: string;
}
/** Phân biệt: AI chưa chạy / model thiếu / sẵn sàng. */
export declare function aiReadiness(): Promise<AiReadiness>;
export declare function aiServiceHealthCheck(): Promise<boolean>;
export {};
//# sourceMappingURL=ai-client.d.ts.map