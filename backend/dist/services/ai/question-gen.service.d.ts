export type AiQuestionType = 'single_choice' | 'multiple_choice' | 'essay';
export type AiDifficulty = 'easy' | 'medium' | 'hard';
export interface DifficultyCounts {
    easy: number;
    medium: number;
    hard: number;
}
export interface DocScopeFilter {
    mode: 'all' | 'heading' | 'pages';
    headings?: string[];
    pageFrom?: number;
    pageTo?: number;
}
export interface NormalizedJobConfig {
    matrix: Record<AiQuestionType, DifficultyCounts>;
    optionCount: 4 | 5;
    chapter: string | null;
    tags: string[];
    pointsByDifficulty: Record<AiDifficulty, number>;
    language: 'vi' | 'en';
    extraInstruction: string | null;
    verify: boolean;
    docScopes: Record<string, DocScopeFilter>;
    totalRequested: number;
}
export declare function normalizeJobConfig(raw: any): NormalizedJobConfig;
/** Kiểm tra câu trích dẫn nguồn có thực sự xuất hiện (hoặc trùng từ khóa cao) trong chunk hay không. */
export declare function verifyQuoteGroundedInChunks(sourceQuote: string | null | undefined, chunkTexts: string[]): boolean;
/** Chuẩn hóa và kiểm tra 1 câu hỏi thô do AI sinh ra. */
export declare function validateAndNormalizeAiDraft(rawItem: any, expectedType: AiQuestionType, availableChunksMap: Map<number, {
    chunkId: number;
    docId: number;
    fileName: string;
    displayFileName: string;
    heading: string | null;
    pageFrom: number | null;
    pageTo: number | null;
    content: string;
}>, fallbackChunks: Array<{
    chunkId: number;
    docId: number;
    fileName: string;
    displayFileName: string;
    heading: string | null;
    pageFrom: number | null;
    pageTo: number | null;
    content: string;
}>, config: NormalizedJobConfig): {
    questionType: AiQuestionType;
    difficulty: AiDifficulty;
    content: string;
    options: never[] | {
        content: string;
        isCorrect: boolean;
    }[];
    explanation: string | null;
    chapter: string | null;
    tags: string[];
    defaultPoints: number;
    sourceChunkIds: number[];
    sourceDocId: number;
    sourceFileName: string;
    sourcePageFrom: number | null;
    sourcePageTo: number | null;
    sourceQuote: string | null;
    qualityFlags: string[];
};
/** Lazy embed các câu hỏi cũ trong ngân hàng chưa có vector để chống trùng chính xác. */
export declare function ensureClassBankEmbeddings(classId: number, lecturerId: number): Promise<void>;
/** Khởi tạo job sinh câu hỏi bằng AI và chạy bất đồng bộ ở nền. */
export declare function createQuestionGenerationJob(classId: number, lecturerId: number, rawBody: any): Promise<{
    id: number;
    classId: number;
    lecturerId: number;
    docIds: any;
    config: any;
    status: "queued" | "running" | "done" | "failed" | "cancelled";
    progress: number;
    errorMessage: any;
    tokensIn: number;
    tokensOut: number;
    createdAt: string;
    finishedAt: string | null;
    drafts: {
        id: number;
        jobId: number;
        classId: number;
        questionType: AiQuestionType;
        difficulty: AiDifficulty;
        content: string;
        options: any;
        explanation: any;
        chapter: any;
        tags: any;
        defaultPoints: number;
        sourceChunkIds: any;
        sourceDocId: number | null;
        sourceFileName: any;
        sourcePageFrom: number | null;
        sourcePageTo: number | null;
        sourceQuote: any;
        qualityFlags: any;
        duplicateOf: number | null;
        duplicateContent: any;
        verifyNote: any;
        status: "draft" | "accepted" | "discarded";
        bankQuestionId: number | null;
        createdAt: string;
        updatedAt: string;
    }[];
}>;
export declare function getQuestionJobDetails(jobId: number, lecturerId: number): Promise<{
    id: number;
    classId: number;
    lecturerId: number;
    docIds: any;
    config: any;
    status: "queued" | "running" | "done" | "failed" | "cancelled";
    progress: number;
    errorMessage: any;
    tokensIn: number;
    tokensOut: number;
    createdAt: string;
    finishedAt: string | null;
    drafts: {
        id: number;
        jobId: number;
        classId: number;
        questionType: AiQuestionType;
        difficulty: AiDifficulty;
        content: string;
        options: any;
        explanation: any;
        chapter: any;
        tags: any;
        defaultPoints: number;
        sourceChunkIds: any;
        sourceDocId: number | null;
        sourceFileName: any;
        sourcePageFrom: number | null;
        sourcePageTo: number | null;
        sourceQuote: any;
        qualityFlags: any;
        duplicateOf: number | null;
        duplicateContent: any;
        verifyNote: any;
        status: "draft" | "accepted" | "discarded";
        bankQuestionId: number | null;
        createdAt: string;
        updatedAt: string;
    }[];
}>;
export declare function listClassQuestionJobs(classId: number, lecturerId: number): Promise<{
    id: number;
    classId: number;
    status: "queued" | "running" | "done" | "failed" | "cancelled";
    progress: number;
    errorMessage: any;
    config: any;
    totalDrafts: number;
    pendingDrafts: number;
    acceptedDrafts: number;
    createdAt: string;
    finishedAt: string | null;
}[]>;
export declare function cancelQuestionJob(jobId: number, lecturerId: number): Promise<{
    id: number;
    classId: number;
    lecturerId: number;
    docIds: any;
    config: any;
    status: "queued" | "running" | "done" | "failed" | "cancelled";
    progress: number;
    errorMessage: any;
    tokensIn: number;
    tokensOut: number;
    createdAt: string;
    finishedAt: string | null;
    drafts: {
        id: number;
        jobId: number;
        classId: number;
        questionType: AiQuestionType;
        difficulty: AiDifficulty;
        content: string;
        options: any;
        explanation: any;
        chapter: any;
        tags: any;
        defaultPoints: number;
        sourceChunkIds: any;
        sourceDocId: number | null;
        sourceFileName: any;
        sourcePageFrom: number | null;
        sourcePageTo: number | null;
        sourceQuote: any;
        qualityFlags: any;
        duplicateOf: number | null;
        duplicateContent: any;
        verifyNote: any;
        status: "draft" | "accepted" | "discarded";
        bankQuestionId: number | null;
        createdAt: string;
        updatedAt: string;
    }[];
}>;
export declare function updateQuestionDraft(draftId: number, lecturerId: number, input: {
    questionType?: AiQuestionType;
    difficulty?: AiDifficulty;
    content?: string;
    explanation?: string | null;
    chapter?: string | null;
    tags?: string[];
    defaultPoints?: number;
    options?: Array<{
        content: string;
        isCorrect?: boolean;
        is_correct?: boolean;
    }>;
}): Promise<{
    id: number;
    jobId: number;
    classId: number;
    questionType: AiQuestionType;
    difficulty: AiDifficulty;
    content: string;
    options: any;
    explanation: any;
    chapter: any;
    tags: any;
    defaultPoints: number;
    sourceChunkIds: any;
    sourceDocId: number | null;
    sourceFileName: any;
    sourcePageFrom: number | null;
    sourcePageTo: number | null;
    sourceQuote: any;
    qualityFlags: any;
    duplicateOf: number | null;
    duplicateContent: any;
    verifyNote: any;
    status: "draft" | "accepted" | "discarded";
    bankQuestionId: number | null;
    createdAt: string;
    updatedAt: string;
}>;
/** Sinh lại 1 bản nháp câu hỏi với cùng loại, độ khó và ngữ cảnh tài liệu. */
export declare function regenerateSingleDraft(draftId: number, lecturerId: number): Promise<{
    id: number;
    jobId: number;
    classId: number;
    questionType: AiQuestionType;
    difficulty: AiDifficulty;
    content: string;
    options: any;
    explanation: any;
    chapter: any;
    tags: any;
    defaultPoints: number;
    sourceChunkIds: any;
    sourceDocId: number | null;
    sourceFileName: any;
    sourcePageFrom: number | null;
    sourcePageTo: number | null;
    sourceQuote: any;
    qualityFlags: any;
    duplicateOf: number | null;
    duplicateContent: any;
    verifyNote: any;
    status: "draft" | "accepted" | "discarded";
    bankQuestionId: number | null;
    createdAt: string;
    updatedAt: string;
}>;
/** Chấp nhận danh sách bản nháp và thêm chính thức vào bank_questions của lớp. */
export declare function acceptQuestionDrafts(lecturerId: number, draftIds: number[]): Promise<{
    acceptedCount: number;
    bankQuestionIds: number[];
}>;
export declare function discardQuestionDrafts(lecturerId: number, draftIds: number[]): Promise<{
    discardedCount: number;
}>;
//# sourceMappingURL=question-gen.service.d.ts.map