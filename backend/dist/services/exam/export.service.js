"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatSubmitReasonVi = formatSubmitReasonVi;
exports.toCsvBuffer = toCsvBuffer;
exports.buildGradingExport = buildGradingExport;
exports.buildViolationsExport = buildViolationsExport;
// src/services/exam/export.service.ts
const node_xlsx_1 = __importDefault(require("node-xlsx"));
const grading_service_js_1 = require("./grading.service.js");
const stats_service_js_1 = require("../proctoring/stats.service.js");
function formatSubmitReasonVi(reason) {
    switch (reason) {
        case 'time_up':
        case 'timeout':
            return 'Tự động nộp khi hết thời gian';
        case 'proctoring':
        case 'violation_threshold':
            return 'Tự động nộp do vượt ngưỡng vi phạm AI';
        case 'lecturer':
        case 'lecturer_force':
            return 'Giảng viên thu bài trực tiếp';
        case 'manual':
        default:
            return 'Thí sinh chủ động nộp bài';
    }
}
function formatGradingStatusVi(status) {
    if (status === 'graded')
        return 'Đã chấm xong';
    if (status === 'needs_manual')
        return 'Chờ chấm tự luận';
    return 'Đang xử lý';
}
function formatVerdictVi(verdict) {
    switch (verdict) {
        case 'confirmed_cheating':
            return 'Xác nhận gian lận';
        case 'suspected':
            return 'Cần xem xét';
        case 'clean':
            return 'Hợp lệ';
        default:
            return 'Chưa hậu kiểm';
    }
}
function formatSeverityVi(severity) {
    if (severity === 'critical')
        return 'Nghiêm trọng';
    if (severity === 'warning')
        return 'Cảnh báo';
    return 'Thông tin';
}
function formatEventReviewVi(status) {
    if (status === 'confirmed_cheating')
        return 'Xác nhận vi phạm';
    if (status === 'dismissed')
        return 'Đã bỏ qua (nhầm)';
    return 'Chờ duyệt';
}
function formatDateTimeVi(val) {
    if (!val)
        return '';
    const d = new Date(val);
    if (Number.isNaN(d.getTime()))
        return String(val);
    return d.toLocaleString('vi-VN', { hour12: false });
}
function sanitizeFileSlug(text) {
    return (text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60) || 'report');
}
function toCsvBuffer(rows) {
    const lines = rows.map((row) => row
        .map((cell) => {
        const raw = cell === null || cell === undefined ? '' : String(cell);
        // Chặn CSV Formula Injection nếu chuỗi bắt đầu bằng =, +, -, @
        const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
        if (/[",\r\n]/.test(safe)) {
            return `"${safe.replace(/"/g, '""')}"`;
        }
        return safe;
    })
        .join(','));
    // Kèm UTF-8 BOM (\uFEFF) để Microsoft Excel trên Windows hiển thị tiếng Việt chuẩn dấu
    return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf8');
}
async function buildGradingExport(examId, format) {
    const { exam, submissions } = await (0, grading_service_js_1.listAttemptsForGrading)(examId);
    const header = [
        'STT',
        'Mã sinh viên',
        'Họ và tên',
        'Thời gian bắt đầu',
        'Thời gian nộp bài',
        'Hình thức nộp bài',
        'Điểm trắc nghiệm',
        'Điểm tự luận / tệp',
        'Điểm bài làm',
        'Điểm trừ vi phạm',
        'Điểm chính thức',
        'Điểm tối đa',
        'Trạng thái chấm',
        'Số cảnh báo AI',
        'Kết luận hậu kiểm',
        'Ghi chú hậu kiểm',
    ];
    const dataRows = submissions.map((s, idx) => [
        idx + 1,
        s.student_code || '',
        s.student_name || '',
        formatDateTimeVi(s.started_at),
        formatDateTimeVi(s.submitted_at),
        formatSubmitReasonVi(s.submit_reason),
        Number(s.objective_score ?? 0),
        Number(s.essay_score ?? 0),
        Number(s.raw_score ?? s.total_score ?? 0),
        Number(s.penalty_score ?? 0),
        Number(s.final_score ?? s.total_score ?? 0),
        Number(s.max_score ?? exam.max_score ?? 0),
        formatGradingStatusVi(s.grading_status),
        Number(s.violations_count ?? 0),
        formatVerdictVi(s.review_verdict),
        s.review_note || '',
    ]);
    const slug = sanitizeFileSlug(exam.name || `exam-${examId}`);
    if (format === 'csv') {
        return {
            buffer: toCsvBuffer([header, ...dataRows]),
            contentType: 'text/csv; charset=utf-8',
            filename: `bang-diem-${slug}.csv`,
        };
    }
    const avgScore = submissions.length > 0
        ? Math.round((submissions.reduce((sum, s) => sum + Number(s.total_score ?? 0), 0) /
            submissions.length) *
            100) / 100
        : 0;
    const summaryRows = [
        ['Chỉ tiêu', 'Giá trị'],
        ['Tên đề thi', exam.name || ''],
        ['Lớp học phần', exam.class_name || ''],
        ['Thời lượng làm bài (phút)', Number(exam.duration_minutes ?? 0)],
        ['Sĩ số lớp', Number(exam.total_enrolled ?? 0)],
        ['Tổng bài đã nộp', submissions.length],
        ['Điểm trung bình', avgScore],
        ['Thời điểm xuất báo cáo', formatDateTimeVi(new Date())],
    ];
    const xlsxBuffer = node_xlsx_1.default.build([
        {
            name: 'Bang diem',
            data: [header, ...dataRows],
            options: {
                '!cols': [
                    { wch: 6 },
                    { wch: 16 },
                    { wch: 26 },
                    { wch: 20 },
                    { wch: 20 },
                    { wch: 32 },
                    { wch: 16 },
                    { wch: 16 },
                    { wch: 14 },
                    { wch: 16 },
                    { wch: 14 },
                    { wch: 12 },
                    { wch: 18 },
                    { wch: 14 },
                    { wch: 20 },
                    { wch: 30 },
                ],
            },
        },
        {
            name: 'Tong quan de thi',
            data: summaryRows,
            options: {
                '!cols': [{ wch: 28 }, { wch: 42 }],
            },
        },
    ]);
    return {
        buffer: Buffer.from(xlsxBuffer),
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        filename: `bang-diem-${slug}.xlsx`,
    };
}
async function buildViolationsExport(examId, format) {
    const { exam, violations, analytics } = await (0, stats_service_js_1.listExamViolations)(examId, { onlyFlagged: false });
    const header = [
        'STT',
        'Mã sự kiện',
        'Mã sinh viên',
        'Họ và tên',
        'Loại hành vi',
        'Mức độ',
        'Thời điểm bắt đầu',
        'Thời điểm kết thúc',
        'Thời lượng (giây)',
        'Thông số kỹ thuật AI',
        'Trạng thái duyệt',
        'Ghi chú giảng viên',
    ];
    const dataRows = violations.map((v, idx) => [
        idx + 1,
        v.event_id,
        v.student_code || '',
        v.student_name || '',
        v.event_label || v.event_type,
        formatSeverityVi(v.severity),
        formatDateTimeVi(v.timestamp),
        formatDateTimeVi(v.ended_at),
        Number(v.duration_seconds ?? 0),
        v.details?.description || '',
        formatEventReviewVi(v.review_status),
        v.review_note || '',
    ]);
    const slug = sanitizeFileSlug(exam.name || `exam-${examId}`);
    if (format === 'csv') {
        return {
            buffer: toCsvBuffer([header, ...dataRows]),
            contentType: 'text/csv; charset=utf-8',
            filename: `nhat-ky-vi-pham-${slug}.csv`,
        };
    }
    const categoryRows = [
        ['Nhóm hành vi AI', 'Số lượt ghi nhận', 'Tỷ trọng (%)', 'Tổng thời lượng (giây)'],
        ...(analytics?.categories ?? []).map((c) => [
            c.label,
            Number(c.count ?? 0),
            Number(c.percentage ?? 0),
            Number(c.totalDurationSec ?? 0),
        ]),
        [],
        ['Tổng khung hình đã phân tích', Number(analytics?.ai_health?.total_frames ?? 0), '', ''],
        ['Tổng khung hình AI lỗi (bỏ qua an toàn)', Number(analytics?.ai_health?.total_ai_errors ?? 0), '', ''],
    ];
    const xlsxBuffer = node_xlsx_1.default.build([
        {
            name: 'Nhat ky vi pham AI',
            data: [header, ...dataRows],
            options: {
                '!cols': [
                    { wch: 6 },
                    { wch: 12 },
                    { wch: 16 },
                    { wch: 26 },
                    { wch: 30 },
                    { wch: 14 },
                    { wch: 20 },
                    { wch: 20 },
                    { wch: 16 },
                    { wch: 38 },
                    { wch: 18 },
                    { wch: 30 },
                ],
            },
        },
        {
            name: 'Thong ke nhom hanh vi',
            data: categoryRows,
            options: {
                '!cols': [{ wch: 38 }, { wch: 18 }, { wch: 16 }, { wch: 22 }],
            },
        },
    ]);
    return {
        buffer: Buffer.from(xlsxBuffer),
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        filename: `nhat-ky-vi-pham-${slug}.xlsx`,
    };
}
//# sourceMappingURL=export.service.js.map