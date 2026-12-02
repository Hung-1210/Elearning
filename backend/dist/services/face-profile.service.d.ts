export declare const CURRENT_FACE_MODEL_VERSION = "buffalo_sc_v1";
export declare const REQUIRED_ENROLL_PHOTOS = 4;
export declare const MIN_INTRA_PROFILE_SIMILARITY = 0.28;
export declare function ensureFaceAttendanceTables(): Promise<void>;
export declare function l2Normalize(vec: number[]): number[];
/** Tính trung bình cộng 4 vector 512 chiều rồi chuẩn hóa L2 về độ dài đơn vị. */
export declare function computeNormalizedMeanEmbedding(embeddings: number[][]): number[];
/** Độ tương đồng Cosine giữa 2 vector (đã hoặc chưa chuẩn hóa L2). */
export declare function cosineSimilarity(a: number[], b: number[]): number;
/** Kiểm tra 4 ảnh đăng ký có cùng thuộc về một người hay không. */
export declare function checkIntraProfileConsistency(embeddings: number[][], minPairwiseSim?: number): {
    ok: boolean;
    minSim: number;
    badPair?: [number, number];
};
/** Chuyển mã lỗi AI sang thông báo tiếng Việt thân thiện cho sinh viên. */
export declare function translateAiFaceErrorVi(err: unknown): string;
export declare function getMyFaceProfile(userId: number): Promise<{
    enrolled: boolean;
    reviewStatus: "unregistered";
    hasUsableApprovedProfile: boolean;
    usingPreviousApproved: boolean;
    needsReEnroll: boolean;
    sidebarDotColor: "red";
    sampleCount: number;
    modelVersion: null;
    consentedAt: null;
    reviewedAt: null;
    reviewerName: null;
    rejectReason: null;
    enrollmentCount: number;
    createdAt: null;
    updatedAt: null;
    photos: never[];
    aiState: "ready" | "not_ready" | "unreachable";
} | {
    enrolled: boolean;
    reviewStatus: "pending" | "approved" | "rejected";
    hasUsableApprovedProfile: boolean;
    usingPreviousApproved: boolean;
    needsReEnroll: boolean;
    sidebarDotColor: "red" | "green" | "yellow";
    sampleCount: number;
    modelVersion: any;
    consentedAt: any;
    reviewedAt: any;
    reviewerName: any;
    rejectReason: any;
    enrollmentCount: number;
    createdAt: any;
    updatedAt: any;
    photos: {
        stepNo: number;
        faceScore: number | null;
        createdAt: Date;
    }[];
    aiState: "ready" | "not_ready" | "unreachable";
}>;
/** Kiểm tra chất lượng ngay từng ảnh trong Wizard 4 bước trước khi gửi lưu. */
export declare function validateEnrollmentStep(imageBuffer: Buffer, stepNo: number): Promise<{
    valid: boolean;
    stepNo: number;
    faceScore: number | null;
    modelVersion: string;
}>;
/** Đăng ký hồ sơ khuôn mặt với 4 ảnh từ camera live. */
export declare function enrollFaceProfile(userId: number, photoBuffers: Buffer[], consented: boolean): Promise<{
    enrolled: boolean;
    reviewStatus: "unregistered";
    hasUsableApprovedProfile: boolean;
    usingPreviousApproved: boolean;
    needsReEnroll: boolean;
    sidebarDotColor: "red";
    sampleCount: number;
    modelVersion: null;
    consentedAt: null;
    reviewedAt: null;
    reviewerName: null;
    rejectReason: null;
    enrollmentCount: number;
    createdAt: null;
    updatedAt: null;
    photos: never[];
    aiState: "ready" | "not_ready" | "unreachable";
} | {
    enrolled: boolean;
    reviewStatus: "pending" | "approved" | "rejected";
    hasUsableApprovedProfile: boolean;
    usingPreviousApproved: boolean;
    needsReEnroll: boolean;
    sidebarDotColor: "red" | "green" | "yellow";
    sampleCount: number;
    modelVersion: any;
    consentedAt: any;
    reviewedAt: any;
    reviewerName: any;
    rejectReason: any;
    enrollmentCount: number;
    createdAt: any;
    updatedAt: any;
    photos: {
        stepNo: number;
        faceScore: number | null;
        createdAt: Date;
    }[];
    aiState: "ready" | "not_ready" | "unreachable";
}>;
/** Xóa hoàn toàn dữ liệu khuôn mặt của sinh viên (DB + 4 ảnh trên đĩa). */
export declare function deleteMyFaceProfile(userId: number): Promise<{
    deleted: boolean;
}>;
/** Đọc ảnh đăng ký của chính sinh viên theo bước 1..4. */
export declare function getMyFaceProfilePhoto(userId: number, stepNo: number): Promise<Buffer>;
/** Lấy vector embedding đã duyệt (chính thức hoặc bản đã duyệt trước đó khi đang chờ duyệt lại). */
export declare function getUsableApprovedEmbedding(studentId: number): Promise<{
    status: 'approved' | 'pending' | 'rejected' | 'unregistered';
    usableEmbedding: number[] | null;
    modelVersion: string | null;
    rejectReason: string | null;
    usingPreviousApproved: boolean;
}>;
export declare function canLecturerAccessStudentProfile(lecturerId: number, studentId: number): Promise<boolean>;
export declare function listClassFaceProfiles(classId: number, filters?: {
    status?: string;
    search?: string;
}): Promise<{
    summary: {
        total: number;
        pending: number;
        approved: number;
        rejected: number;
        unregistered: number;
    };
    items: {
        studentId: number;
        studentName: string;
        loginId: string;
        status: "pending" | "unregistered" | "approved" | "rejected";
        sampleCount: number;
        modelVersion: any;
        consentedAt: any;
        reviewedBy: number | null;
        reviewerName: any;
        reviewedAt: any;
        rejectReason: any;
        enrollmentCount: number;
        hasPreviousApproved: boolean;
        photoSteps: any;
        updatedAt: any;
    }[];
}>;
export declare function getStudentFaceProfilePhotoForLecturer(lecturerId: number, studentId: number, stepNo: number): Promise<Buffer>;
export declare function reviewStudentFaceProfile(lecturerId: number, studentId: number, input: {
    action: 'approve' | 'reject';
    reason?: string;
}): Promise<{
    studentId: number;
    reviewStatus: string;
    rejectReason: string | null;
}>;
export declare function reviewBulkStudentFaceProfiles(lecturerId: number, input: {
    userIds: number[];
    action: 'approve' | 'reject';
    reason?: string;
}): Promise<{
    updatedCount: number;
    updatedUserIds: number[];
}>;
//# sourceMappingURL=face-profile.service.d.ts.map