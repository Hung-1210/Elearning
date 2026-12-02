export declare const INGEST_PIPELINE_VERSION = "v3";
export declare function getExpectedEmbedModelTag(): string;
export interface ClassDocAiStatus {
    docId: number;
    fileName: string;
    displayFileName: string;
    categoryName: string;
    status: 'pending' | 'processing' | 'ready' | 'failed' | 'unsupported';
    errorCode: string | null;
    errorMessage: string | null;
    pageCount: number | null;
    charCount: number | null;
    chunkCount: number;
    updatedAt: string | null;
    headings: string[];
}
/** Đưa 1 tài liệu vào hàng đợi lập chỉ mục RAG (không chặn luồng gọi API). */
export declare function enqueueDocumentIngestion(docId: number, opts?: {
    force?: boolean;
}): Promise<void>;
/** Tự động kiểm tra và đưa các tài liệu của lớp chưa có trong doc_ingestions vào hàng đợi. */
export declare function ensureClassDocsQueued(classId: number): Promise<void>;
/** Khôi phục các tài liệu đang pending/processing khi khởi động lại server. */
export declare function resumePendingIngestionsOnStartup(): Promise<void>;
/** Lấy trạng thái lập chỉ mục của tất cả tài liệu đính kèm trong 1 lớp học. */
export declare function getClassDocsAiStatus(classId: number): Promise<{
    geminiConfigured: boolean;
    docs: ClassDocAiStatus[];
}>;
/** Giảng viên yêu cầu lập chỉ mục lại (reindex) 1 tài liệu. */
export declare function reindexDocumentForLecturer(lecturerId: number, docId: number): Promise<{
    docId: number;
    status: string;
}>;
//# sourceMappingURL=ingestion.service.d.ts.map