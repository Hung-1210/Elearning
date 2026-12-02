"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BROWSER_EVENT_TYPES = void 0;
exports.queueSupervisorNotice = queueSupervisorNotice;
exports.getIngestionMetrics = getIngestionMetrics;
exports.ingestFrame = ingestFrame;
exports.ingestBrowserEvent = ingestBrowserEvent;
// src/services/proctoring/ingestion.service.ts
const node_crypto_1 = require("node:crypto");
const database_js_1 = require("../../config/database.js");
const http_error_js_1 = require("../../utils/http-error.js");
const ai_client_js_1 = require("./ai-client.js");
const policy_js_1 = require("./policy.js");
const exam_service_js_1 = require("../exam/exam.service.js");
const event_tracker_js_1 = require("./event-tracker.js");
const storage_js_1 = require("./storage.js");
const attempt_service_js_1 = require("../exam/attempt.service.js");
const monitor_socket_js_1 = require("../../sockets/monitor.socket.js");
exports.BROWSER_EVENT_TYPES = ['tab_hidden', 'window_blur', 'fullscreen_exit', 'camera_lost'];
// ---------------------------------------------------------------------------
// Latest-frame: tối đa 1 frame đang xử lý cho mỗi attempt. Frame đến khi đang bận bị đếm `dropped`.
// ---------------------------------------------------------------------------
const inFlight = new Set();
const metrics = {
    received: 0,
    processed: 0,
    dropped: 0,
    aiDegraded: 0,
    browserEvents: 0,
    aiLatencyMs: [],
};
const lastDegradeBroadcast = new Map();
const lastHeartbeatBroadcast = new Map();
const pendingNoticesByAttempt = new Map();
const DEGRADE_BROADCAST_INTERVAL_MS = 30_000;
const HEARTBEAT_BROADCAST_INTERVAL_MS = 3_000;
function queueSupervisorNotice(attemptId, notice) {
    pendingNoticesByAttempt.set(attemptId, notice);
}
function drainSupervisorNotice(attemptId) {
    const notice = pendingNoticesByAttempt.get(attemptId);
    if (notice)
        pendingNoticesByAttempt.delete(attemptId);
    return notice;
}
function getIngestionMetrics() {
    const lat = [...metrics.aiLatencyMs].sort((a, b) => a - b);
    const pct = (p) => (lat.length ? lat[Math.min(lat.length - 1, Math.round((p / 100) * (lat.length - 1)))] : null);
    return {
        received: metrics.received, processed: metrics.processed, dropped: metrics.dropped,
        aiDegraded: metrics.aiDegraded, browserEvents: metrics.browserEvents, inFlight: inFlight.size,
        aiLatencyMs: { p50: pct(50), p95: pct(95), p99: pct(99) },
    };
}
async function ingestFrame(attemptId, imageBuffer, requestId) {
    metrics.received += 1;
    if (inFlight.has(attemptId)) {
        metrics.dropped += 1;
        const notice = drainSupervisorNotice(attemptId);
        return {
            warnings: [], shouldAutoSubmit: false, aiStatus: 'dropped', requestId,
            ...(notice ? { supervisorNotice: notice } : {}),
        };
    }
    inFlight.add(attemptId);
    try {
        return await processFrame(attemptId, imageBuffer, requestId);
    }
    finally {
        inFlight.delete(attemptId);
    }
}
async function loadAttemptContext(attemptId) {
    return (0, database_js_1.queryOne)(`SELECT a.*, u.name AS student_name, COALESCE(ul.login_id, '') AS student_code,
            (SELECT COUNT(*) FROM attempt_answers aa
              WHERE aa.attempt_id = a.id
                AND (COALESCE(array_length(aa.selected_option_ids, 1), 0) > 0
                     OR COALESCE(NULLIF(TRIM(aa.text_answer), ''), aa.file_path) IS NOT NULL))::int AS progress_answered,
            (SELECT COUNT(*) FROM exam_questions eq WHERE eq.exam_id = a.exam_id)::int AS total_questions
       FROM exam_attempts a
       JOIN users u ON u.id = a.student_id
       LEFT JOIN user_login_id ul ON ul.user_id = u.id
      WHERE a.id = $1`, [attemptId]);
}
async function computeViolationSummary(attemptId, autoSubmitThreshold) {
    const counts = await (0, database_js_1.queryOne)(`SELECT COUNT(*) FILTER (WHERE severity = 'critical')::text AS crit, COUNT(*)::text AS total
       FROM proctoring_events WHERE attempt_id = $1 AND is_confirmed = TRUE`, [attemptId]);
    return {
        criticalConfirmed: Number(counts?.crit ?? '0'),
        totalConfirmed: Number(counts?.total ?? '0'),
        autoSubmitThreshold,
    };
}
async function processFrame(attemptId, imageBuffer, requestId) {
    const attempt = await loadAttemptContext(attemptId);
    if (!attempt)
        throw new http_error_js_1.HttpError(404, 'Không tìm thấy lần làm bài');
    const supervisorNotice = drainSupervisorNotice(attemptId);
    if (attempt.status !== 'in_progress') {
        return {
            warnings: [],
            shouldAutoSubmit: true,
            aiStatus: 'disabled',
            requestId,
            ...(supervisorNotice ? { supervisorNotice } : {}),
        };
    }
    const settingsRow = await (0, database_js_1.queryOne)('SELECT * FROM exam_proctoring_settings WHERE exam_id = $1', [attempt.exam_id]);
    const settings = (0, exam_service_js_1.mapSettingsRow)(settingsRow);
    if (!settings.enabled) {
        return {
            warnings: [], shouldAutoSubmit: false, aiStatus: 'disabled', requestId,
            ...(supervisorNotice ? { supervisorNotice } : {}),
        };
    }
    // Lưu snapshot mới nhất (1 file ghi đè / attempt) để màn hình Live Monitor hiển thị hình thật của thí sinh
    await (0, storage_js_1.saveLatestAttemptFrame)(attemptId, imageBuffer).catch((err) => {
        console.warn(`[ingestion] Không lưu được latest frame cho attempt=${attemptId}:`, err);
    });
    const now = new Date();
    const io = (0, monitor_socket_js_1.getMonitorIo)();
    // Tự đóng episode "mồ côi" nếu khoảng cách so với frame trước quá xa
    if (attempt.last_frame_at) {
        const gapMs = now.getTime() - new Date(attempt.last_frame_at).getTime();
        if (gapMs > (0, policy_js_1.cameraGapThresholdMs)(settings)) {
            await (0, database_js_1.withTransaction)((client) => (0, event_tracker_js_1.closeStaleEpisodes)(client, attemptId, 0, new Date(attempt.last_frame_at)));
        }
    }
    const identityCheckDue = !attempt.last_identity_check_at ||
        (now.getTime() - new Date(attempt.last_identity_check_at).getTime()) >= settings.identityRecheckIntervalSec * 1000;
    const defaultObjectStride = settings.frameIntervalMs < 2000 ? 2 : 1;
    const objectStride = Math.max(1, Number(process.env.AI_OBJECT_EVERY_N_FRAMES ?? defaultObjectStride));
    const objectDue = (Number(attempt.frame_count ?? 0) % objectStride) === 0;
    const run = (0, policy_js_1.buildRunFlags)(settings, !!attempt.reference_embedding, identityCheckDue, objectDue);
    let analysis;
    try {
        analysis = await (0, ai_client_js_1.analyzeFrame)({ imageBuffer, referenceEmbedding: attempt.reference_embedding, run, requestId });
    }
    catch (err) {
        // Lỗi AI KHÔNG phải vi phạm của thí sinh: không phát mẫu hành vi, không đóng/mở episode.
        const code = err instanceof ai_client_js_1.AiServiceError ? err.code : 'AI_UNKNOWN';
        const message = err instanceof Error ? err.message : 'Lỗi AI không xác định';
        metrics.aiDegraded += 1;
        await (0, database_js_1.query)('UPDATE exam_attempts SET ai_error_count = ai_error_count + 1, last_frame_at = $2 WHERE id = $1', [attemptId, now]);
        console.error(`[ingestion] req=${requestId} attempt=${attemptId} AI lỗi (${code}): ${message}`);
        notifyDegraded(io, attempt.exam_id, attemptId, attempt.student_id, code, message);
        emitHeartbeatThrottled(io, attempt.exam_id, {
            attemptId,
            lastFrameAt: now.toISOString(),
            progressAnswered: Number(attempt.progress_answered ?? 0),
            totalQuestions: Number(attempt.total_questions ?? 0),
            faceCount: null,
            aiStatus: 'degraded',
        });
        return {
            warnings: [], shouldAutoSubmit: false, aiStatus: 'degraded', requestId,
            aiError: { code, message: 'Hệ thống giám sát AI tạm thời không phân tích được. Bài làm của bạn không bị ảnh hưởng.' },
            ...(supervisorNotice ? { supervisorNotice } : {}),
        };
    }
    metrics.processed += 1;
    metrics.aiLatencyMs.push(analysis.inferenceMs);
    if (metrics.aiLatencyMs.length > 500)
        metrics.aiLatencyMs.shift();
    const degraded = (0, policy_js_1.degradedModules)(analysis, run);
    if (degraded.length) {
        metrics.aiDegraded += 1;
        console.error(`[ingestion] req=${requestId} attempt=${attemptId} module lỗi: ${JSON.stringify(analysis.moduleErrors)}`);
        notifyDegraded(io, attempt.exam_id, attemptId, attempt.student_id, 'AI_MODULE_DEGRADED', degraded.join(','));
    }
    const samples = (0, policy_js_1.evaluateAnalysis)(analysis, settings, run);
    const identityChecked = run.identity && analysis.moduleStatus.identity === 'ok';
    const { newlyConfirmed } = await (0, database_js_1.withTransaction)(async (client) => {
        const r = await (0, event_tracker_js_1.applyBehaviorSamples)(client, attemptId, samples, now);
        await client.query(`UPDATE exam_attempts SET last_frame_at=$2, frame_count = frame_count + 1
         ${identityChecked ? ', last_identity_check_at = $2' : ''} WHERE id=$1`, [attemptId, now]);
        // Lưu ảnh bằng chứng cho MỖI episode vừa được xác nhận lần đầu
        for (const ev of r.newlyConfirmed) {
            const relPath = await (0, storage_js_1.saveEvidenceImage)(attemptId, imageBuffer);
            const expiresAt = new Date(now.getTime() + settings.evidenceRetentionDays * 86400_000);
            await client.query(`INSERT INTO proctoring_evidence (event_id, attempt_id, file_path, size_bytes, captured_at, expires_at, ai_payload)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`, [ev.id, attemptId, relPath, imageBuffer.length, now, expiresAt, JSON.stringify({
                    requestId, inferenceMs: analysis.inferenceMs, modelVersions: analysis.modelVersions,
                    faceCount: analysis.faceCount, moduleStatus: analysis.moduleStatus,
                    primary: analysis.primary, objects: analysis.objects,
                })]);
        }
        return r;
    });
    emitHeartbeatThrottled(io, attempt.exam_id, {
        attemptId,
        lastFrameAt: now.toISOString(),
        progressAnswered: Number(attempt.progress_answered ?? 0),
        totalQuestions: Number(attempt.total_questions ?? 0),
        faceCount: analysis.faceCount,
        aiStatus: degraded.length ? 'degraded' : 'ok',
    });
    const violationSummary = await computeViolationSummary(attemptId, settings.violationAction === 'auto_submit' ? settings.autoSubmitAfterViolations : null);
    const warnings = newlyConfirmed.map((ev) => ({
        id: ev.id,
        type: ev.eventType,
        severity: ev.severity,
        messageVi: policy_js_1.BEHAVIOR_META[ev.eventType]?.messageVi ?? ev.eventType,
    }));
    // Broadcast realtime events to lecturer monitor room via Socket.IO
    for (const w of warnings) {
        (0, monitor_socket_js_1.broadcastViolation)(io, attempt.exam_id, {
            eventId: w.id,
            attemptId,
            studentId: attempt.student_id,
            studentName: attempt.student_name,
            studentCode: attempt.student_code,
            eventType: w.type,
            severity: w.severity,
            messageVi: w.messageVi,
            occurredAt: now.toISOString(),
            violationCount: violationSummary.totalConfirmed,
        });
    }
    let shouldAutoSubmit = false;
    if (settings.violationAction === 'auto_submit' && newlyConfirmed.some((e) => e.severity === 'critical')
        && violationSummary.criticalConfirmed >= settings.autoSubmitAfterViolations) {
        shouldAutoSubmit = true;
        await (0, attempt_service_js_1.submitAttempt)(attemptId, 'proctoring');
        (0, monitor_socket_js_1.broadcastAttemptStatus)(io, attempt.exam_id, { attemptId, status: 'submitted', submitReason: 'proctoring' });
    }
    return {
        warnings: warnings.map(({ type, severity, messageVi }) => ({ type, severity, messageVi })),
        shouldAutoSubmit,
        requestId,
        inferenceMs: analysis.inferenceMs,
        violationSummary,
        aiStatus: degraded.length ? 'degraded' : 'ok',
        ...(degraded.length ? { aiError: { code: 'AI_MODULE_DEGRADED', message: 'Một số chức năng giám sát AI tạm thời không hoạt động.', modules: degraded } } : {}),
        ...(supervisorNotice ? { supervisorNotice } : {}),
    };
}
/** Ghi nhận sự kiện trình duyệt (rời tab, mất focus, thoát fullscreen, mất camera) theo mô hình episode. */
async function ingestBrowserEvent(attemptId, eventType, active, requestId = (0, node_crypto_1.randomUUID)()) {
    if (!exports.BROWSER_EVENT_TYPES.includes(eventType)) {
        throw new http_error_js_1.HttpError(400, 'Loại sự kiện trình duyệt không hợp lệ');
    }
    const attempt = await loadAttemptContext(attemptId);
    if (!attempt)
        throw new http_error_js_1.HttpError(404, 'Không tìm thấy lần làm bài');
    if (attempt.status !== 'in_progress') {
        return { warnings: [], shouldAutoSubmit: true, aiStatus: 'disabled', requestId };
    }
    const settingsRow = await (0, database_js_1.queryOne)('SELECT * FROM exam_proctoring_settings WHERE exam_id = $1', [attempt.exam_id]);
    const settings = (0, exam_service_js_1.mapSettingsRow)(settingsRow);
    if (!settings.enabled) {
        return { warnings: [], shouldAutoSubmit: false, aiStatus: 'disabled', requestId };
    }
    if (eventType !== 'camera_lost' && !settings.detectTabSwitch) {
        return { warnings: [], shouldAutoSubmit: false, aiStatus: 'ok', requestId };
    }
    metrics.browserEvents += 1;
    const now = new Date();
    const meta = policy_js_1.BEHAVIOR_META[eventType];
    const { newlyConfirmed } = await (0, database_js_1.withTransaction)((client) => (0, event_tracker_js_1.applyBehaviorSamples)(client, attemptId, [{
            type: eventType,
            active,
            severity: meta.severity,
            minSamples: meta.minSamples,
            minDurationMs: 0,
        }], now));
    const violationSummary = await computeViolationSummary(attemptId, settings.violationAction === 'auto_submit' ? settings.autoSubmitAfterViolations : null);
    const io = (0, monitor_socket_js_1.getMonitorIo)();
    const warnings = newlyConfirmed.map((ev) => ({
        id: ev.id,
        type: ev.eventType,
        severity: ev.severity,
        messageVi: policy_js_1.BEHAVIOR_META[ev.eventType]?.messageVi ?? ev.eventType,
    }));
    for (const w of warnings) {
        (0, monitor_socket_js_1.broadcastViolation)(io, attempt.exam_id, {
            eventId: w.id,
            attemptId,
            studentId: attempt.student_id,
            studentName: attempt.student_name,
            studentCode: attempt.student_code,
            eventType: w.type,
            severity: w.severity,
            messageVi: w.messageVi,
            occurredAt: now.toISOString(),
            violationCount: violationSummary.totalConfirmed,
        });
    }
    return {
        warnings: warnings.map(({ type, severity, messageVi }) => ({ type, severity, messageVi })),
        shouldAutoSubmit: false,
        aiStatus: 'ok',
        requestId,
        violationSummary,
    };
}
function notifyDegraded(io, examId, attemptId, studentId, code, detail) {
    const last = lastDegradeBroadcast.get(examId) ?? 0;
    if (Date.now() - last < DEGRADE_BROADCAST_INTERVAL_MS)
        return;
    lastDegradeBroadcast.set(examId, Date.now());
    (0, monitor_socket_js_1.broadcastAiStatus)(io, examId, { attemptId, studentId, status: 'degraded', code, detail, at: new Date().toISOString() });
}
function emitHeartbeatThrottled(io, examId, payload) {
    const last = lastHeartbeatBroadcast.get(payload.attemptId) ?? 0;
    if (Date.now() - last < HEARTBEAT_BROADCAST_INTERVAL_MS)
        return;
    lastHeartbeatBroadcast.set(payload.attemptId, Date.now());
    (0, monitor_socket_js_1.broadcastFrameHeartbeat)(io, examId, payload);
}
//# sourceMappingURL=ingestion.service.js.map