"use strict";
// src/services/exam/visibility.ts
// Quy tắc công bố điểm & xem lại đáp án thuần (không I/O), dùng chung cho attempt.service,
// exam.routes và unit test để đảm bảo không lộ điểm khi result_visibility = hidden / after_close.
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeStudentResultVisibility = computeStudentResultVisibility;
function computeStudentResultVisibility(input) {
    const now = input.now ?? new Date();
    const isSubmitted = input.attemptStatus !== 'in_progress';
    const mode = input.resultVisibility ?? 'after_close';
    const examClosed = now >= new Date(input.examEndTime);
    const canSeeScore = isSubmitted && (mode === 'immediately' ||
        (mode === 'after_close' && examClosed));
    const canReviewAnswers = canSeeScore && Boolean(input.allowReview);
    const reason = !isSubmitted
        ? null
        : canSeeScore
            ? null
            : mode === 'hidden'
                ? 'Điểm số bài thi này được ẩn theo cấu hình của giảng viên.'
                : 'Điểm số sẽ được công bố sau khi kỳ thi kết thúc.';
    return {
        isSubmitted,
        canSeeScore,
        canReviewAnswers,
        reason,
    };
}
//# sourceMappingURL=visibility.js.map