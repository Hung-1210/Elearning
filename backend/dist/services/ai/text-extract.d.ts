export interface ExtractedPage {
    page: number;
    text: string;
}
export interface ExtractionResult {
    status: 'ok' | 'unsupported' | 'scanned_pdf' | 'too_large' | 'parse_error';
    errorCode?: 'scanned_pdf' | 'too_large' | 'parse_error' | 'unsupported';
    errorMessage?: string;
    pages: ExtractedPage[];
    pageCount: number;
    charCount: number;
}
export declare const SUPPORTED_DOC_EXTENSIONS: Set<string>;
export declare const MAX_DOC_PAGES = 300;
export declare const MAX_DOC_CHARS = 1500000;
export declare function isSupportedDocExtension(fileNameOrPath: string): boolean;
/** Trích xuất văn bản theo từng trang từ file tài liệu trên đĩa hoặc Buffer. */
export declare function extractDocumentPages(filePathOrBuffer: string | Buffer, fileNameHint?: string): Promise<ExtractionResult>;
//# sourceMappingURL=text-extract.d.ts.map