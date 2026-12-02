import type { ExtractedPage } from './text-extract.js';
export interface DocumentChunk {
    chunkIndex: number;
    heading: string | null;
    pageFrom: number;
    pageTo: number;
    content: string;
    embedInput: string;
    tokenCount: number;
}
export interface ChunkOptions {
    targetTokens?: number;
    overlapTokens?: number;
    maxPagesPerChunk?: number;
}
/** Ước lượng số token (~1 token / 4 ký tự tiếng Việt/Anh). */
export declare function estimateTokenCount(text: string): number;
/** Nhận diện dòng tiêu đề chương/mục trong tài liệu học thuật tiếng Việt & tiếng Anh. */
export declare function detectHeadingLine(line: string): string | null;
export declare function cleanDisplayFileName(rawFileName: string): string;
/** Chia danh sách trang văn bản thành các chunk có chồng lấn (overlap) và gắn tiêu đề mục + số trang. */
export declare function chunkDocumentPages(pages: ExtractedPage[], rawFileName: string, opts?: ChunkOptions): DocumentChunk[];
//# sourceMappingURL=chunker.d.ts.map