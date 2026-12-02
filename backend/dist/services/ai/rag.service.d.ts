import { HttpError } from '../../utils/http-error.js';
import { type RetrievedChunk } from './vector-store.js';
export interface RagCitationItem {
    n: number;
    chunkId: number;
    docId: number;
    fileName: string;
    displayFileName: string;
    pageFrom: number | null;
    pageTo: number | null;
    heading: string | null;
    snippet: string;
}
export declare function listRagConversations(classId: number, userId: number, isLecturer: boolean): Promise<{
    examLock: {
        locked: boolean;
        examName: string | null;
        deadlineAt: string | null;
    };
    conversations: {
        id: number;
        classId: number;
        userId: number;
        title: string;
        docScope: any;
        createdAt: string;
        updatedAt: string;
    }[];
}>;
export declare function createRagConversation(classId: number, userId: number, input?: {
    title?: string;
    docScope?: number[] | null;
}): Promise<{
    id: number;
    classId: number;
    userId: number;
    title: string;
    docScope: any;
    createdAt: string;
    updatedAt: string;
}>;
export declare function updateRagConversation(conversationId: number, userId: number, input: {
    title?: string;
    docScope?: number[] | null;
}): Promise<{
    id: number;
    classId: number;
    userId: number;
    title: string;
    docScope: any;
    createdAt: string;
    updatedAt: string;
}>;
export declare function deleteRagConversation(conversationId: number, userId: number): Promise<{
    deleted: boolean;
}>;
export declare function getRagConversationMessages(conversationId: number, userId: number): Promise<{
    conversation: {
        id: number;
        classId: number;
        title: string;
        docScope: number[] | null;
    };
    messages: {
        id: number;
        conversationId: number;
        role: "user" | "assistant";
        content: string;
        citations: any;
        grounded: boolean;
        latencyMs: number | null;
        feedback: 1 | -1 | null;
        createdAt: string;
    }[];
}>;
export declare function setRagMessageFeedback(messageId: number, userId: number, feedback: -1 | 1 | null): Promise<{
    id: number;
    feedback: 1 | -1 | null;
}>;
/** Lấy 4 câu hỏi gợi ý cho lớp học (có cache theo bộ tài liệu đã index). */
export declare function getSuggestedQuestionsForClass(classId: number): Promise<string[]>;
export declare function buildCitationsFromRetrievedChunks(answerText: string, chunks: RetrievedChunk[]): RagCitationItem[];
/** Thực thi luồng RAG Chat và bắn sự kiện SSE (meta, delta, citations, done, error). */
export declare function streamRagChatResponse(opts: {
    conversationId: number;
    userId: number;
    isLecturer: boolean;
    question: string;
    docScope?: number[] | null;
    signal?: AbortSignal;
    sendEvent: (event: string, data: any) => void;
}): Promise<void>;
export declare function mapAiErrorToHttp(err: unknown): HttpError;
//# sourceMappingURL=rag.service.d.ts.map