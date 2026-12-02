export declare function formatSubmitReasonVi(reason?: string | null): string;
export declare function toCsvBuffer(rows: Array<Array<string | number | null | undefined>>): Buffer;
export declare function buildGradingExport(examId: number, format: 'xlsx' | 'csv'): Promise<{
    buffer: Buffer<ArrayBufferLike>;
    contentType: string;
    filename: string;
}>;
export declare function buildViolationsExport(examId: number, format: 'xlsx' | 'csv'): Promise<{
    buffer: Buffer<ArrayBufferLike>;
    contentType: string;
    filename: string;
}>;
//# sourceMappingURL=export.service.d.ts.map