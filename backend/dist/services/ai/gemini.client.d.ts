export type GeminiErrorCode = 'MISSING_API_KEY' | 'RATE_LIMIT' | 'QUOTA_EXCEEDED' | 'TIMEOUT' | 'BAD_RESPONSE' | 'UPSTREAM_ERROR';
export declare class GeminiApiError extends Error {
    code: GeminiErrorCode;
    status?: number | undefined;
    cause?: unknown | undefined;
    constructor(code: GeminiErrorCode, message: string, status?: number | undefined, cause?: unknown | undefined);
}
export interface GeminiPart {
    text?: string;
    inlineData?: {
        mimeType: string;
        data: string;
    };
}
export interface GeminiContent {
    role: 'user' | 'model';
    parts: GeminiPart[];
}
export type GeminiTaskType = 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY' | 'SEMANTIC_SIMILARITY' | 'CLASSIFICATION';
export declare function setGeminiFetchForTest(fn: typeof fetch | null): void;
export declare function getGeminiApiKey(): string;
export declare function isGeminiConfigured(): boolean;
export declare function getChatModel(): string;
export declare function getEmbedModel(): string;
/** Gọi Gemini sinh văn bản (tự động fallback sang gemini-2.5-flash nếu model cấu hình trả về 404/400). */
export declare function generateText(opts: {
    systemInstruction?: string;
    contents: GeminiContent[];
    temperature?: number;
    maxOutputTokens?: number;
    thinkingBudget?: number;
    timeoutMs?: number;
}): Promise<{
    text: string;
    tokensIn: number;
    tokensOut: number;
}>;
/** Gọi Gemini sinh JSON tuân thủ responseSchema (Structured Output). */
export declare function generateStructuredJson<T = any>(opts: {
    systemInstruction?: string;
    prompt: string;
    responseSchema: Record<string, any>;
    temperature?: number;
    maxOutputTokens?: number;
    thinkingBudget?: number;
    timeoutMs?: number;
}): Promise<{
    data: T;
    rawText: string;
    tokensIn: number;
    tokensOut: number;
}>;
/** Parse JSON an toàn (chịu được trường hợp bọc trong ```json ... ```). */
export declare function safeParseJson<T = any>(raw: string): T;
/**
 * Stream văn bản từ Gemini qua SSE (:streamGenerateContent?alt=sse),
 * tự động fallback sang model dự phòng (gemini-2.5-flash) hoặc generateContent chuẩn (giống Old backend rag) nếu cần.
 */
export declare function streamGenerateText(opts: {
    systemInstruction?: string;
    contents: GeminiContent[];
    temperature?: number;
    thinkingBudget?: number;
    signal?: AbortSignal;
    onDelta: (deltaText: string) => void;
}): Promise<{
    fullText: string;
    tokensIn: number;
    tokensOut: number;
}>;
/** Tạo vector embedding 768 chiều (đã chuẩn hóa L2) cho 1 đoạn văn bản. */
export declare function embedText(text: string, _taskType?: GeminiTaskType): Promise<number[]>;
/**
 * Tạo vector embedding 768 chiều theo lô (không dùng taskType bất đối xứng để giống Old backend rag,
 * tự động fallback sang :embedContent đơn lẻ hoặc model embedding dự phòng nếu batch lỗi).
 */
export declare function embedBatch(texts: string[], _taskType?: GeminiTaskType): Promise<{
    embeddings: number[][];
    tokensIn: number;
}>;
//# sourceMappingURL=gemini.client.d.ts.map