export type ResultVisibilityMode = 'immediately' | 'after_close' | 'hidden';
export interface VisibilityCheckInput {
    attemptStatus: string;
    resultVisibility: ResultVisibilityMode | string | null | undefined;
    allowReview: boolean | null | undefined;
    examEndTime: Date | string;
    now?: Date;
}
export interface VisibilityCheckResult {
    isSubmitted: boolean;
    canSeeScore: boolean;
    canReviewAnswers: boolean;
    reason: string | null;
}
export declare function computeStudentResultVisibility(input: VisibilityCheckInput): VisibilityCheckResult;
//# sourceMappingURL=visibility.d.ts.map