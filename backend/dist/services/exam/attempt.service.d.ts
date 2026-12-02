import type { PoolClient } from 'pg';
import { pool } from '../../config/database.js';
export declare function createPrecheckSession(examId: number, studentId: number, imageBuffer: Buffer): Promise<{
    precheckId: string;
    expiresAt: Date;
}>;
export declare function startAttempt(examId: number, studentId: number, precheckId?: string): Promise<any>;
export declare function getAttemptForStudent(clientOrPool: PoolClient | typeof pool, attemptId: number): Promise<any>;
export declare function saveAnswer(attemptId: number, examQuestionId: number, payload: {
    selectedOptionIds?: number[];
    textAnswer?: string;
    filePath?: string;
    isFlagged?: boolean;
}): Promise<void>;
/** Tải lên tệp bài làm cho câu hỏi thuộc loại `file_upload`. */
export declare function uploadAnswerFile(attemptId: number, examQuestionId: number, file: {
    originalname: string;
    buffer: Buffer;
    size?: number;
}): Promise<{
    filePath: string;
    fileName: string;
    sizeBytes: number;
}>;
/** Đọc tệp bài làm đính kèm (cho phép chủ bài thi hoặc giảng viên/trợ giảng phụ trách lớp). */
export declare function getAnswerFileForDownload(attemptId: number, examQuestionId: number, requester: {
    userId: number;
    role?: string;
}): Promise<{
    buffer: Buffer<ArrayBufferLike>;
    fileName: string;
    filePath: string;
}>;
export declare function submitAttempt(attemptId: number, reason: 'manual' | 'time_up' | 'proctoring' | 'lecturer'): Promise<any>;
export declare function autoSubmitExpiredAttempts(): Promise<number>;
//# sourceMappingURL=attempt.service.d.ts.map