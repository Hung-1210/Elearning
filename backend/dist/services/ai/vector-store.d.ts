import type { PoolClient } from 'pg';
import { type DocumentChunk } from './chunker.js';
export interface RetrievedChunk {
    chunkId: number;
    docId: number;
    fileName: string;
    displayFileName: string;
    chunkIndex: number;
    heading: string | null;
    pageFrom: number | null;
    pageTo: number | null;
    content: string;
    tokenCount: number;
    vectorSim: number;
    ftsScore: number;
    rrfScore: number;
}
/** Tạo chuỗi truy vấn OR ('tu1 | tu2 | tu3') an toàn cho to_tsquery('simple', ...) */
export declare function buildOrTsQueryString(rawQuery: string): string | null;
/** Ghi đè toàn bộ chunk + vector(768) của 1 tài liệu trong transaction. */
export declare function replaceDocumentChunks(client: PoolClient, docId: number, chunks: DocumentChunk[], embeddings: number[][]): Promise<void>;
/**
 * Thuật toán Reciprocal Rank Fusion (RRF) kết hợp kết quả Vector Search + Full-Text Search,
 * đồng thời giới hạn số chunk tối đa của 1 tài liệu khi có nhiều tài liệu cùng khớp.
 */
export declare function mergeHybridResultsRRF(vectorHits: Array<{
    chunkId: number;
    docId: number;
    fileName: string;
    chunkIndex: number;
    heading: string | null;
    pageFrom: number | null;
    pageTo: number | null;
    content: string;
    tokenCount: number;
    vectorSim: number;
}>, ftsHits: Array<{
    chunkId: number;
    docId: number;
    fileName: string;
    chunkIndex: number;
    heading: string | null;
    pageFrom: number | null;
    pageTo: number | null;
    content: string;
    tokenCount: number;
    ftsScore: number;
}>, topK?: number, maxAdjacentPerDoc?: number): RetrievedChunk[];
/** Truy vấn Hybrid (pgvector cosine + PostgreSQL Full-Text Search OR + RRF) trong phạm vi tài liệu của lớp. */
export declare function hybridRetrieveClassChunks(opts: {
    classId: number;
    queryText: string;
    queryEmbedding: number[];
    docScope?: number[] | null;
    topK?: number;
}): Promise<{
    chunks: RetrievedChunk[];
    maxVectorSim: number;
}>;
/** Lưu hoặc cập nhật vector embedding cho câu hỏi trong ngân hàng câu hỏi. */
export declare function upsertBankQuestionEmbedding(bankQuestionId: number, classId: number, embedding: number[]): Promise<void>;
/** Tìm câu hỏi gần nhất trong ngân hàng câu hỏi của lớp bằng pgvector cosine. */
export declare function findDuplicateInClassBank(classId: number, embedding: number[], similarityThreshold?: number): Promise<{
    bankQuestionId: number;
    content: string;
    similarity: number;
} | null>;
//# sourceMappingURL=vector-store.d.ts.map