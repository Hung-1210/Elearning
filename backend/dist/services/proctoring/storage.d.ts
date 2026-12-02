export declare const PROCTORING_DIR = "proctoring";
export declare const ANSWER_FILES_DIR = "answer-files";
export declare const FACE_PROFILES_DIR = "face-profiles";
export declare const ATTENDANCE_DIR = "attendance";
export declare const MAX_ANSWER_FILE_BYTES: number;
export declare const ALLOWED_ANSWER_EXTENSIONS: Set<string>;
/** Ghi buffer ảnh, trả về path TƯƠNG ĐỐI để lưu vào cột proctoring_evidence.file_path. */
export declare function saveEvidenceImage(attemptId: number, buffer: Buffer): Promise<string>;
/** Đọc lại file theo path tương đối đã lưu trong DB, có chống path traversal. */
export declare function readEvidenceImage(relPath: string): Promise<Buffer>;
export declare function deleteEvidenceImage(relPath: string): Promise<void>;
/** Ghi đè ảnh mới nhất của attempt (1 file duy nhất `latest.jpg` / attempt) cho màn Live Monitor. */
export declare function saveLatestAttemptFrame(attemptId: number, buffer: Buffer): Promise<string>;
/** Đọc ảnh mới nhất của attempt (nếu chưa có thì thử ảnh tham chiếu lúc pre-check). */
export declare function readLatestAttemptFrame(attemptId: number, fallbackRelPath?: string | null): Promise<Buffer | null>;
/** Xóa ảnh snapshot tạm `latest.jpg` của attempt sau khi ca thi đã đóng hoặc hết hạn. */
export declare function deleteLatestAttemptFrame(attemptId: number): Promise<void>;
/** Làm sạch tên file đính kèm bài làm và kiểm tra đuôi file hợp lệ. */
export declare function sanitizeAnswerFileName(originalName: string): {
    safeName: string;
    ext: string;
};
/** Trích xuất tên file hiển thị thân thiện từ relPath đã lưu trong DB. */
export declare function extractOriginalAnswerFileName(relPath: string): string;
/** Lưu file bài làm cho câu hỏi `file_upload` vào `private-uploads/answer-files/<attemptId>/...`. */
export declare function saveAttemptAnswerFile(attemptId: number, questionId: number, originalName: string, buffer: Buffer): Promise<{
    relPath: string;
    fileName: string;
    sizeBytes: number;
}>;
/** Đọc file bài làm từ `private-uploads/answer-files/...`, có chống path traversal. */
export declare function readAttemptAnswerFile(relPath: string): Promise<{
    buffer: Buffer;
    fileName: string;
}>;
/** Xóa file bài làm cũ khi sinh viên tải lên file thay thế. */
export declare function deleteAttemptAnswerFile(relPath: string): Promise<void>;
/** Lưu 1 trong 4 ảnh đăng ký hồ sơ khuôn mặt vào `private-uploads/face-profiles/<userId>/`. */
export declare function saveFaceProfilePhoto(userId: number, stepNo: number, buffer: Buffer): Promise<string>;
/** Xóa toàn bộ thư mục ảnh hồ sơ khuôn mặt của một người dùng. */
export declare function deleteUserFaceProfileDir(userId: number): Promise<void>;
/** Lưu ảnh bằng chứng khi điểm danh khuôn mặt không khớp (`mismatch`). */
export declare function saveAttendanceEvidence(sessionId: number, roundNo: number, studentId: number, buffer: Buffer): Promise<string>;
//# sourceMappingURL=storage.d.ts.map