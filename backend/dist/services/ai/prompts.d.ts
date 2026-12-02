import type { RetrievedChunk } from './vector-store.js';
export declare function buildRagSystemPrompt(className: string, chunks: RetrievedChunk[]): string;
export declare function buildQueryRewritePrompt(recentTurns: Array<{
    role: 'user' | 'assistant';
    content: string;
}>, latestQuestion: string): string;
export declare const SUGGESTED_QUESTIONS_SCHEMA: {
    type: string;
    properties: {
        questions: {
            type: string;
            items: {
                type: string;
            };
        };
    };
    required: string[];
};
export declare function buildSuggestedQuestionsPrompt(className: string, sampleChunks: Array<{
    fileName: string;
    heading: string | null;
    content: string;
}>): string;
export declare function buildQuestionGenerationSystemPrompt(language?: 'vi' | 'en'): string;
export declare function buildQuestionGenerationUserPrompt(opts: {
    questionType: 'single_choice' | 'multiple_choice' | 'essay';
    counts: {
        easy: number;
        medium: number;
        hard: number;
    };
    optionCount: 4 | 5;
    chapter?: string | null;
    language?: 'vi' | 'en';
    extraInstruction?: string | null;
    chunks: Array<{
        chunkId: number;
        displayFileName: string;
        heading: string | null;
        pageFrom: number | null;
        pageTo: number | null;
        content: string;
    }>;
    avoidContents?: string[];
}): string;
export declare function getQuestionGenerationSchema(): Record<string, any>;
export declare const QUESTION_VERIFICATION_SCHEMA: {
    type: string;
    properties: {
        results: {
            type: string;
            items: {
                type: string;
                properties: {
                    index: {
                        type: string;
                    };
                    correctOptionIndices: {
                        type: string;
                        items: {
                            type: string;
                        };
                    };
                    isGrounded: {
                        type: string;
                    };
                    note: {
                        type: string;
                    };
                };
                required: string[];
            };
        };
    };
    required: string[];
};
export declare function buildQuestionVerificationPrompt(items: Array<{
    index: number;
    questionType: string;
    content: string;
    options: Array<{
        content: string;
    }>;
    contextText: string;
}>): string;
//# sourceMappingURL=prompts.d.ts.map