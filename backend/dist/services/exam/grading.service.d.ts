export type PenaltyMode = 'none' | 'percent_25' | 'percent_50' | 'zero' | 'custom';
export declare function computeFinalScore(rawScore: number | null | undefined, penaltyScore: number | null | undefined): number;
export declare function resolvePenaltyScore(rawScore: number, mode: PenaltyMode, customPenalty?: number): number;
export declare function ensureGradingAuditSchema(): Promise<void>;
export declare function listAttemptsForGrading(examId: number): Promise<{
    exam: any;
    submissions: {
        attempt_id: string;
        student_id: string;
        student_name: any;
        student_code: any;
        submitted_at: any;
        started_at: any;
        submit_reason: any;
        objective_score: number;
        essay_score: number;
        raw_score: number;
        penalty_score: number;
        penalty_mode: PenaltyMode;
        total_score: number;
        max_score: number;
        final_score: number;
        grading_status: any;
        status: string;
        violations_count: number;
        review_verdict: any;
        review_note: any;
        needs_manual_grading: boolean;
    }[];
}>;
export declare function getAttemptForGrading(attemptId: number): Promise<any>;
export declare function gradeEssayAnswer(attemptId: number, examQuestionId: number, graderId: number, score: number, comment?: string): Promise<void>;
export declare function gradeAttemptBatch(attemptId: number, graderId: number, grades: Array<{
    question_id: number | string;
    points: number;
    feedback?: string;
}>): Promise<any>;
//# sourceMappingURL=grading.service.d.ts.map