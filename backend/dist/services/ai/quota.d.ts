export declare const STUDENT_CHAT_HOURLY_LIMIT = 30;
export declare const STUDENT_CHAT_DAILY_LIMIT = 150;
export declare const LECTURER_CHAT_HOURLY_LIMIT = 100;
export declare const LECTURER_JOB_DAILY_LIMIT = 10;
export declare const MAX_QUESTIONS_PER_JOB = 50;
export declare function logAiUsage(params: {
    userId: number;
    classId?: number | null;
    feature: 'chat' | 'generate' | 'embed';
    tokensIn: number;
    tokensOut: number;
}): Promise<void>;
/** Kiểm tra sinh viên có đang trong ca thi (in_progress) của lớp hay không. */
export declare function checkStudentActiveExamLock(userId: number, classId: number, isLecturer: boolean): Promise<{
    locked: boolean;
    examName: string | null;
    deadlineAt: string | null;
}>;
export declare function assertStudentNotInActiveExam(userId: number, classId: number, isLecturer: boolean): Promise<void>;
/** Kiểm tra hạn mức chat RAG (SV: 30 tin/giờ, 150 tin/ngày; GV: 100 tin/giờ). */
export declare function assertChatQuota(userId: number, isLecturer: boolean): Promise<void>;
/** Kiểm tra hạn mức tạo câu hỏi bằng AI của giảng viên (10 job/ngày, 1 job đang chạy/lớp). */
export declare function assertQuestionGenQuota(lecturerId: number, classId: number): Promise<void>;
//# sourceMappingURL=quota.d.ts.map