export declare const EMBEDDING_DIM: number;
/** Chuẩn hóa L2 một vector số thực về độ dài đơn vị (1.0). */
export declare function l2NormalizeVec(vec: number[]): number[];
/** Tính độ tương đồng Cosine giữa 2 vector cùng chiều. */
export declare function cosineSim(a: number[], b: number[]): number;
/** Chuyển mảng số sang chuỗi literal '[v1,v2,...]' cho cột vector(768) của pgvector. */
export declare function toPgVectorLiteral(vec: number[], expectedDim?: number): string;
/** Đọc chuỗi '[v1,v2,...]' hoặc mảng từ pgvector thành number[]. */
export declare function parsePgVectorLiteral(raw: unknown): number[] | null;
/** Đảm bảo đầy đủ bảng & cột cho RAG Chat và Sinh câu hỏi AI khi khởi động. */
export declare function ensureAiRagTables(): Promise<void>;
//# sourceMappingURL=schema.d.ts.map