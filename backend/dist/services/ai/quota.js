"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_QUESTIONS_PER_JOB = exports.LECTURER_JOB_DAILY_LIMIT = exports.LECTURER_CHAT_HOURLY_LIMIT = exports.STUDENT_CHAT_DAILY_LIMIT = exports.STUDENT_CHAT_HOURLY_LIMIT = void 0;
exports.logAiUsage = logAiUsage;
exports.checkStudentActiveExamLock = checkStudentActiveExamLock;
exports.assertStudentNotInActiveExam = assertStudentNotInActiveExam;
exports.assertChatQuota = assertChatQuota;
exports.assertQuestionGenQuota = assertQuestionGenQuota;
// src/services/ai/quota.ts
const database_js_1 = require("../../config/database.js");
const http_error_js_1 = require("../../utils/http-error.js");
const schema_js_1 = require("./schema.js");
exports.STUDENT_CHAT_HOURLY_LIMIT = 30;
exports.STUDENT_CHAT_DAILY_LIMIT = 150;
exports.LECTURER_CHAT_HOURLY_LIMIT = 100;
exports.LECTURER_JOB_DAILY_LIMIT = 10;
exports.MAX_QUESTIONS_PER_JOB = 50;
async function logAiUsage(params) {
    await (0, schema_js_1.ensureAiRagTables)();
    await (0, database_js_1.query)(`INSERT INTO ai_usage_logs (user_id, class_id, feature, tokens_in, tokens_out)
     VALUES ($1, $2, $3, $4, $5)`, [
        params.userId,
        params.classId ?? null,
        params.feature,
        Math.max(0, Math.round(params.tokensIn || 0)),
        Math.max(0, Math.round(params.tokensOut || 0)),
    ]).catch((err) => {
        console.warn('[ai-quota] Không thể ghi log sử dụng AI:', err?.message);
    });
}
/** Kiểm tra sinh viên có đang trong ca thi (in_progress) của lớp hay không. */
async function checkStudentActiveExamLock(userId, classId, isLecturer) {
    if (isLecturer) {
        return { locked: false, examName: null, deadlineAt: null };
    }
    const active = await (0, database_js_1.queryOne)(`SELECT e.name AS exam_name, ea.deadline_at
       FROM exam_attempts ea
       JOIN exams e ON e.id = ea.exam_id
      WHERE ea.student_id = $1
        AND e.class_id = $2
        AND ea.status = 'in_progress'
        AND ea.deadline_at > NOW()
      ORDER BY ea.started_at DESC
      LIMIT 1`, [userId, classId]);
    if (!active) {
        return { locked: false, examName: null, deadlineAt: null };
    }
    return {
        locked: true,
        examName: active.exam_name,
        deadlineAt: new Date(active.deadline_at).toISOString(),
    };
}
async function assertStudentNotInActiveExam(userId, classId, isLecturer) {
    const lock = await checkStudentActiveExamLock(userId, classId, isLecturer);
    if (lock.locked) {
        throw new http_error_js_1.HttpError(403, `Tạm khóa Trợ giảng AI trong thời gian bạn đang làm bài thi "${lock.examName}". Vui lòng hoàn thành và nộp bài thi trước.`);
    }
}
/** Kiểm tra hạn mức chat RAG (SV: 30 tin/giờ, 150 tin/ngày; GV: 100 tin/giờ). */
async function assertChatQuota(userId, isLecturer) {
    await (0, schema_js_1.ensureAiRagTables)();
    const stats = await (0, database_js_1.queryOne)(`SELECT
       COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '1 hour')::text AS hourly_count,
       COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours')::text AS daily_count,
       MIN(created_at) FILTER (WHERE created_at >= NOW() - INTERVAL '1 hour') AS oldest_in_hour
     FROM ai_usage_logs
    WHERE user_id = $1 AND feature = 'chat'`, [userId]);
    const hourly = Number(stats?.hourly_count ?? 0);
    const daily = Number(stats?.daily_count ?? 0);
    const hourlyLimit = isLecturer ? exports.LECTURER_CHAT_HOURLY_LIMIT : exports.STUDENT_CHAT_HOURLY_LIMIT;
    if (hourly >= hourlyLimit) {
        const retryDate = stats?.oldest_in_hour
            ? new Date(new Date(stats.oldest_in_hour).getTime() + 60 * 60 * 1000)
            : new Date(Date.now() + 15 * 60 * 1000);
        const timeStr = retryDate.toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
        });
        throw new http_error_js_1.HttpError(429, `Bạn đã dùng hết ${hourlyLimit} câu hỏi trong giờ này, vui lòng thử lại sau ${timeStr}.`);
    }
    if (!isLecturer && daily >= exports.STUDENT_CHAT_DAILY_LIMIT) {
        throw new http_error_js_1.HttpError(429, `Bạn đã dùng hết hạn mức ${exports.STUDENT_CHAT_DAILY_LIMIT} câu hỏi trong ngày hôm nay. Vui lòng quay lại vào ngày mai.`);
    }
}
/** Kiểm tra hạn mức tạo câu hỏi bằng AI của giảng viên (10 job/ngày, 1 job đang chạy/lớp). */
async function assertQuestionGenQuota(lecturerId, classId) {
    await (0, schema_js_1.ensureAiRagTables)();
    const runningJob = await (0, database_js_1.queryOne)(`SELECT id FROM ai_generation_jobs
      WHERE class_id = $1 AND status IN ('queued', 'running')
      LIMIT 1`, [classId]);
    if (runningJob) {
        throw new http_error_js_1.HttpError(409, `Lớp học đang có một tiến trình tạo câu hỏi AI (#${runningJob.id}) đang chạy. Vui lòng chờ hoàn tất hoặc hủy tiến trình đó trước.`);
    }
    const daily = await (0, database_js_1.queryOne)(`SELECT COUNT(*)::text AS cnt
       FROM ai_generation_jobs
      WHERE lecturer_id = $1
        AND created_at >= NOW() - INTERVAL '24 hours'
        AND status <> 'cancelled'`, [lecturerId]);
    if (Number(daily?.cnt ?? 0) >= exports.LECTURER_JOB_DAILY_LIMIT) {
        throw new http_error_js_1.HttpError(429, `Bạn đã sử dụng hết hạn mức ${exports.LECTURER_JOB_DAILY_LIMIT} lần tạo câu hỏi bằng AI trong 24 giờ qua.`);
    }
}
//# sourceMappingURL=quota.js.map