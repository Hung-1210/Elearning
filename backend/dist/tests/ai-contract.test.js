"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// Contract test giữa Node AI client ↔ FastAPI (mô phỏng các phản hồi/lỗi HTTP ở biên fetch;
// hành vi với 4 model thật đã được kiểm bằng AI/tests/smoke_ai.py).
// Chạy: npm test --prefix backend
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
let mode = 'ok';
let hits = 0;
let lastRequestIdHeader = null;
const okBody = (over = {}) => ({
    schema_version: 'proctoring.analyze.v2',
    request_id: 'r1',
    inference_started_at: '2026-01-01T00:00:00Z',
    completed_at: '2026-01-01T00:00:01Z',
    inference_ms: 500,
    modules: {
        face: { status: 'ok', face_count: 1, primary: { bbox: [1, 2, 3, 4], score: 0.9 } },
        identity: { status: 'ok', similarity: 0.8 },
        head_pose: { status: 'ok', yaw: 50, pitch: 1, roll: 0 },
        gaze: { status: 'not_requested' },
        objects: { status: 'ok', detections: [] },
    },
    model_versions: { face: 'f' },
    timings_ms: { total: 500 },
    ...over,
});
const jsonResponse = (status, body) => new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
});
const mockFetch = async (input, init) => {
    hits += 1;
    const headers = new Headers(init?.headers);
    lastRequestIdHeader = headers.get('X-Request-Id');
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.endsWith('/ready')) {
        if (mode === 'ready-ok') {
            return jsonResponse(200, {
                status: 'ready',
                models: { face_detector: { status: 'loaded', version: 'buffalo_l', error: null } },
            });
        }
        if (mode === 'ready-missing') {
            return jsonResponse(503, {
                status: 'not_ready',
                models: { objects: { status: 'failed', version: null, error: 'missing checkpoint' } },
            });
        }
        throw new TypeError('fetch failed');
    }
    if (mode === 'timeout') {
        return await new Promise((_resolve, reject) => {
            const signal = init?.signal;
            if (signal?.aborted) {
                const err = new Error('The operation was aborted');
                err.name = 'AbortError';
                reject(err);
                return;
            }
            signal?.addEventListener('abort', () => {
                const err = new Error('The operation was aborted');
                err.name = 'AbortError';
                reject(err);
            }, { once: true });
        });
    }
    if (mode === 'unreachable') {
        throw new TypeError('fetch failed');
    }
    if (mode === 'busy')
        return jsonResponse(429, { error: { code: 'AI_BUSY', message: 'busy' } });
    if (mode === 'unavailable')
        return jsonResponse(503, { error: { code: 'MODEL_UNAVAILABLE', message: 'chưa sẵn sàng' } });
    if (mode === 'old')
        return jsonResponse(200, { face_count: 1, primary: null, objects: [] });
    if (mode === 'badjson') {
        return new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } });
    }
    if (mode === 'noface') {
        return jsonResponse(200, okBody({
            modules: {
                face: { status: 'ok', face_count: 0, primary: null },
                identity: { status: 'no_face' },
                head_pose: { status: 'no_face' },
                gaze: { status: 'not_requested' },
                objects: { status: 'ok', detections: [] },
            },
        }));
    }
    if (mode === 'objdown') {
        return jsonResponse(200, okBody({
            modules: { ...okBody().modules, objects: { status: 'unavailable', error: 'no ckpt' } },
        }));
    }
    if (mode === 'register-noface') {
        return jsonResponse(422, { error: { code: 'NO_FACE', message: 'Không phát hiện khuôn mặt' } });
    }
    if (mode === 'register-ok') {
        return jsonResponse(200, {
            embedding: new Array(512).fill(0.05),
            model_versions: { face_recognition: 'buffalo_l' },
            face: { score: 0.92 },
        });
    }
    return jsonResponse(200, okBody());
};
let client;
let policy;
let visibility;
let examService;
let exportService;
let gradingService;
let storageService;
let faceProfileService;
let attendanceService;
let aiChunker;
let aiTextExtract;
let aiSchema;
let aiVectorStore;
let aiQuestionGen;
let aiRagService;
let aiGeminiClient;
let db;
let settings;
const run = { face: true, headPose: true, gaze: false, objects: true, identity: true };
(0, node_test_1.before)(async () => {
    process.env.AI_SERVICE_URL = 'http://127.0.0.1:8500';
    process.env.AI_SERVICE_TIMEOUT_MS = '120';
    process.env.AI_MAX_RETRIES = '0';
    process.env.AI_BREAKER_FAILURES = '3';
    process.env.AI_BREAKER_OPEN_MS = '60000';
    client = await Promise.resolve().then(() => __importStar(require('../services/proctoring/ai-client.js')));
    policy = await Promise.resolve().then(() => __importStar(require('../services/proctoring/policy.js')));
    visibility = await Promise.resolve().then(() => __importStar(require('../services/exam/visibility.js')));
    examService = await Promise.resolve().then(() => __importStar(require('../services/exam/exam.service.js')));
    exportService = await Promise.resolve().then(() => __importStar(require('../services/exam/export.service.js')));
    gradingService = await Promise.resolve().then(() => __importStar(require('../services/exam/grading.service.js')));
    storageService = await Promise.resolve().then(() => __importStar(require('../services/proctoring/storage.js')));
    faceProfileService = await Promise.resolve().then(() => __importStar(require('../services/face-profile.service.js')));
    attendanceService = await Promise.resolve().then(() => __importStar(require('../services/attendance.service.js')));
    aiChunker = await Promise.resolve().then(() => __importStar(require('../services/ai/chunker.js')));
    aiTextExtract = await Promise.resolve().then(() => __importStar(require('../services/ai/text-extract.js')));
    aiSchema = await Promise.resolve().then(() => __importStar(require('../services/ai/schema.js')));
    aiVectorStore = await Promise.resolve().then(() => __importStar(require('../services/ai/vector-store.js')));
    aiQuestionGen = await Promise.resolve().then(() => __importStar(require('../services/ai/question-gen.service.js')));
    aiRagService = await Promise.resolve().then(() => __importStar(require('../services/ai/rag.service.js')));
    aiGeminiClient = await Promise.resolve().then(() => __importStar(require('../services/ai/gemini.client.js')));
    db = await Promise.resolve().then(() => __importStar(require('../config/database.js')));
    client.setFetchImplForTest(mockFetch);
    settings = policy.resolveProctoringSettings({
        enabled: true,
        trackHeadPose: true,
        detectPhone: true,
        detectNoFace: true,
        noFaceGraceSec: 1,
    });
});
(0, node_test_1.after)(async () => {
    client.setFetchImplForTest(null);
    client.resetBreakerForTest();
    await db.pool.end().catch(() => { });
});
const frame = (requestId) => ({
    imageBuffer: Buffer.from([0xff, 0xd8, 0xff]),
    referenceEmbedding: new Array(512).fill(0.01),
    run,
    requestId,
});
const fail = async (p) => p.then(() => strict_1.default.fail('phải ném lỗi'), (e) => e);
(0, node_test_1.test)('parse v2: camelCase, status từng module, metadata & X-Request-Id header', async () => {
    client.resetBreakerForTest();
    mode = 'ok';
    const a = await client.analyzeFrame(frame('req-trace-123'));
    strict_1.default.equal(lastRequestIdHeader, 'req-trace-123');
    strict_1.default.equal(a.faceCount, 1);
    strict_1.default.equal(a.moduleStatus.headPose, 'ok');
    strict_1.default.equal(a.moduleStatus.gaze, 'not_requested');
    strict_1.default.equal(a.primary?.headPose?.yaw, 50);
    strict_1.default.equal(a.primary?.similarity, 0.8);
    strict_1.default.equal(a.inferenceMs, 500);
});
(0, node_test_1.test)('không thấy mặt = faceCount 0 (đã chạy), có mẫu no_face; không có mẫu góc đầu', async () => {
    mode = 'noface';
    const a = await client.analyzeFrame(frame());
    strict_1.default.equal(a.faceCount, 0);
    const s = policy.evaluateAnalysis(a, settings, run);
    strict_1.default.equal(s.find((x) => x.type === 'no_face')?.active, true);
    strict_1.default.equal(s.some((x) => x.type.startsWith('head_')), false);
});
(0, node_test_1.test)('góc đầu vượt ngưỡng => mẫu head_turn active', async () => {
    mode = 'ok';
    const a = await client.analyzeFrame(frame());
    const s = policy.evaluateAnalysis(a, settings, run);
    strict_1.default.equal(s.some((x) => x.type.startsWith('head_turn') && x.active), true);
});
(0, node_test_1.test)('YOLO unavailable: KHÔNG phát mẫu object_*, face rule vẫn chạy, báo degraded', async () => {
    mode = 'objdown';
    const a = await client.analyzeFrame(frame());
    const s = policy.evaluateAnalysis(a, settings, run);
    strict_1.default.equal(s.some((x) => x.type.startsWith('object_')), false);
    strict_1.default.equal(s.some((x) => x.type === 'multiple_faces'), true);
    strict_1.default.deepEqual(policy.degradedModules(a, run), ['objects']);
});
(0, node_test_1.test)('face detector lỗi (faceCount=null) => không phát no_face/multiple_faces', () => {
    const a = {
        requestId: 'x',
        moduleStatus: {
            face: 'error',
            identity: 'skipped_face_unavailable',
            headPose: 'skipped_face_unavailable',
            gaze: 'not_requested',
            objects: 'ok',
        },
        moduleErrors: {},
        faceCount: null,
        primary: null,
        objects: [],
    };
    const s = policy.evaluateAnalysis(a, settings, run);
    strict_1.default.equal(s.some((x) => x.type === 'no_face' || x.type === 'multiple_faces' || x.type === 'identity_mismatch'), false);
});
(0, node_test_1.test)('schema cũ => AI_SCHEMA_MISMATCH (không đọc field deprecated)', async () => {
    mode = 'old';
    const e = await fail(client.analyzeFrame(frame()));
    strict_1.default.equal(e.code, 'AI_SCHEMA_MISMATCH');
});
(0, node_test_1.test)('429 => AI_BUSY, 503 => AI_MODEL_UNAVAILABLE, JSON hỏng => AI_BAD_RESPONSE', async () => {
    client.resetBreakerForTest();
    mode = 'busy';
    strict_1.default.equal((await fail(client.analyzeFrame(frame()))).code, 'AI_BUSY');
    mode = 'unavailable';
    strict_1.default.equal((await fail(client.analyzeFrame(frame()))).code, 'AI_MODEL_UNAVAILABLE');
    mode = 'badjson';
    strict_1.default.equal((await fail(client.analyzeFrame(frame()))).code, 'AI_BAD_RESPONSE');
});
(0, node_test_1.test)('register-face: ảnh không đạt => AiInputError (không mở circuit breaker); ảnh đạt => 512-dim', async () => {
    client.resetBreakerForTest();
    mode = 'register-noface';
    const e = await fail(client.registerFace(Buffer.from([1])));
    strict_1.default.equal(e.name, 'AiInputError');
    strict_1.default.equal(e.code, 'NO_FACE');
    strict_1.default.equal(client.getBreakerState().failures, 0);
    mode = 'register-ok';
    const okRes = await client.registerFace(Buffer.from([0xff, 0xd8, 0xff]));
    strict_1.default.equal(okRes.embedding.length, 512);
    strict_1.default.equal(okRes.faceScore, 0.92);
});
(0, node_test_1.test)('aiReadiness: phân biệt ready / not_ready / unreachable', async () => {
    mode = 'ready-ok';
    strict_1.default.equal((await client.aiReadiness()).state, 'ready');
    mode = 'ready-missing';
    strict_1.default.equal((await client.aiReadiness()).state, 'not_ready');
    mode = 'ready-down';
    strict_1.default.equal((await client.aiReadiness()).state, 'unreachable');
});
(0, node_test_1.test)('timeout => AI_TIMEOUT; lỗi hạ tầng liên tiếp mở circuit breaker, không gọi AI nữa', async () => {
    client.resetBreakerForTest();
    mode = 'timeout';
    const beforeHits = hits;
    strict_1.default.equal((await fail(client.analyzeFrame(frame()))).code, 'AI_TIMEOUT');
    strict_1.default.equal((await fail(client.analyzeFrame(frame()))).code, 'AI_TIMEOUT');
    strict_1.default.equal((await fail(client.analyzeFrame(frame()))).code, 'AI_TIMEOUT');
    strict_1.default.equal(client.getBreakerState().open, true);
    const hitsOpen = hits;
    strict_1.default.equal((await fail(client.analyzeFrame(frame()))).code, 'AI_CIRCUIT_OPEN');
    strict_1.default.equal(hits, hitsOpen, 'breaker mở thì không được gọi AI');
    strict_1.default.equal(hitsOpen - beforeHits, 3);
});
(0, node_test_1.test)('buildRunFlags & resolveProctoringSettings: objectStride tắt YOLO ở frame xen kẽ và clamp biên hợp lệ', () => {
    const strictResolved = policy.resolveProctoringSettings({
        enabled: true,
        headSensitivity: 'strict',
        gazeSensitivity: 'strict',
        trackGaze: true,
        detectPhone: true,
        frameIntervalMs: 100, // thấp hơn min 500 => phải clamp về 500
        objectConfThreshold: 0.99, // cao hơn max 0.95 => phải clamp về 0.95
    });
    strict_1.default.equal(strictResolved.headYawThresholdDeg, policy.HEAD_PRESETS.strict.headYawThresholdDeg);
    strict_1.default.equal(strictResolved.gazeYawThresholdDeg, policy.GAZE_PRESETS.strict.gazeYawThresholdDeg);
    strict_1.default.equal(strictResolved.frameIntervalMs, 500);
    strict_1.default.equal(strictResolved.objectConfThreshold, 0.95);
    const flagsObjectSkipped = policy.buildRunFlags(strictResolved, true, false, false);
    strict_1.default.equal(flagsObjectSkipped.face, true);
    strict_1.default.equal(flagsObjectSkipped.headPose, true);
    strict_1.default.equal(flagsObjectSkipped.gaze, true);
    strict_1.default.equal(flagsObjectSkipped.objects, false, 'objectDue=false phải bỏ qua YOLO');
    strict_1.default.equal(flagsObjectSkipped.identity, false, 'identityCheckDue=false phải bỏ qua so khớp');
    const disabledSettings = policy.resolveProctoringSettings({ enabled: false, detectPhone: true });
    const disabledFlags = policy.buildRunFlags(disabledSettings, true, true, true);
    strict_1.default.deepEqual(disabledFlags, {
        face: false, headPose: false, gaze: false, objects: false, identity: false,
    });
});
(0, node_test_1.test)('computeStudentResultVisibility: thực thi nghiêm ngặt immediately / after_close / hidden và allow_review', () => {
    const now = new Date('2026-05-01T10:00:00Z');
    const futureClose = '2026-05-01T12:00:00Z';
    const pastClose = '2026-05-01T09:00:00Z';
    // Đang làm bài dở => không bao giờ hiển thị điểm/đáp án
    const inProgress = visibility.computeStudentResultVisibility({
        attemptStatus: 'in_progress',
        resultVisibility: 'immediately',
        allowReview: true,
        examEndTime: pastClose,
        now,
    });
    strict_1.default.equal(inProgress.canSeeScore, false);
    strict_1.default.equal(inProgress.canReviewAnswers, false);
    // after_close nhưng đề chưa đóng => ẩn điểm + trả lý do rõ ràng
    const beforeClose = visibility.computeStudentResultVisibility({
        attemptStatus: 'submitted',
        resultVisibility: 'after_close',
        allowReview: true,
        examEndTime: futureClose,
        now,
    });
    strict_1.default.equal(beforeClose.canSeeScore, false);
    strict_1.default.equal(beforeClose.canReviewAnswers, false);
    strict_1.default.ok(beforeClose.reason?.includes('kết thúc'));
    // after_close và đề đã đóng => cho xem điểm, allow_review quyết định xem chi tiết
    const afterCloseNoReview = visibility.computeStudentResultVisibility({
        attemptStatus: 'submitted',
        resultVisibility: 'after_close',
        allowReview: false,
        examEndTime: pastClose,
        now,
    });
    strict_1.default.equal(afterCloseNoReview.canSeeScore, true);
    strict_1.default.equal(afterCloseNoReview.canReviewAnswers, false);
    // hidden => ẩn vĩnh viễn kể cả sau khi đóng đề
    const hidden = visibility.computeStudentResultVisibility({
        attemptStatus: 'submitted',
        resultVisibility: 'hidden',
        allowReview: true,
        examEndTime: pastClose,
        now,
    });
    strict_1.default.equal(hidden.canSeeScore, false);
    strict_1.default.equal(hidden.canReviewAnswers, false);
    strict_1.default.ok(hidden.reason?.includes('ẩn'));
});
(0, node_test_1.test)('resolveProctoringSettings: chuẩn hóa low/medium/high & undefined khớp CHECK constraint PostgreSQL', () => {
    const r1 = policy.resolveProctoringSettings({
        enabled: true,
        headSensitivity: 'medium',
        gazeSensitivity: 'medium',
        gazeYawThresholdDeg: undefined,
        violationAction: 'invalid_val',
    });
    strict_1.default.equal(r1.headSensitivity, 'normal');
    strict_1.default.equal(r1.gazeSensitivity, 'normal');
    strict_1.default.equal(r1.violationAction, 'warn_and_log');
    strict_1.default.equal(r1.gazeYawThresholdDeg, policy.GAZE_PRESETS.normal.gazeYawThresholdDeg);
    const r2 = policy.resolveProctoringSettings({
        headSensitivity: 'low',
        gazeSensitivity: 'high',
    });
    strict_1.default.equal(r2.headSensitivity, 'relaxed');
    strict_1.default.equal(r2.gazeSensitivity, 'strict');
    const rCustom = policy.resolveProctoringSettings({
        headSensitivity: 'custom',
        headYawThresholdDeg: 42,
        headPitchThresholdDeg: 19,
    });
    strict_1.default.equal(rCustom.headSensitivity, 'custom');
    strict_1.default.equal(rCustom.headYawThresholdDeg, 42);
    strict_1.default.equal(rCustom.headPitchThresholdDeg, 19);
});
(0, node_test_1.test)('evaluateAnalysis (gaze): liếc mắt vượt ngưỡng phát mẫu warning đúng hướng như nghiêng đầu', async () => {
    mode = 'ok';
    const gazeSettings = policy.resolveProctoringSettings({
        enabled: true,
        trackHeadPose: true,
        trackGaze: true,
        gazeSensitivity: 'normal', // 20 deg
    });
    const gazeFlags = policy.buildRunFlags(gazeSettings, false, false, false);
    const parsed = client.parseAnalyzeResponse(okBody({
        modules: {
            face: { status: 'ok', face_count: 1, primary: { bbox: [10, 10, 110, 130], score: 0.95 } },
            identity: { status: 'not_requested' },
            head_pose: { status: 'ok', yaw: 2, pitch: -8, roll: 0 },
            gaze: { status: 'ok', yaw: 24.5, pitch: -11.0 },
            objects: { status: 'not_requested' },
        },
    }), 'g1');
    const samples = policy.evaluateAnalysis(parsed, gazeSettings, gazeFlags);
    const gazeLeft = samples.find((s) => s.type === 'gaze_left');
    const gazeRight = samples.find((s) => s.type === 'gaze_right');
    strict_1.default.ok(gazeLeft && gazeLeft.active === true, 'yaw +24.5 > 20 => gaze_left active');
    strict_1.default.equal(gazeLeft.severity, 'warning');
    strict_1.default.ok(policy.BEHAVIOR_META.gaze_left.messageVi.includes('liếc mắt sang trái'));
    strict_1.default.ok(gazeRight && gazeRight.active === false);
});
(0, node_test_1.test)('QuestionBank: createBankQuestion & updateBankQuestion COMMIT trước khi đọc lại từ pool (chống lỗi 404 READ COMMITTED)', async () => {
    // Mô phỏng chính xác cơ chế READ COMMITTED của PostgreSQL:
    // kết nối khác trong pool CHỈ nhìn thấy bản ghi sau khi transaction client đã chạy COMMIT.
    const committedQuestions = new Map();
    const committedOptions = new Map();
    let nextId = 41;
    const origConnect = db.pool.connect.bind(db.pool);
    db.pool.connect = async () => {
        let inTx = false;
        const stagedQuestions = new Map();
        const stagedOptions = new Map();
        return {
            release() { },
            async query(sql, params = []) {
                const s = sql.trim().toUpperCase();
                if (s === 'BEGIN') {
                    inTx = true;
                    return { rows: [], rowCount: 0 };
                }
                if (s === 'COMMIT') {
                    for (const [k, v] of stagedQuestions)
                        committedQuestions.set(k, v);
                    for (const [k, v] of stagedOptions)
                        committedOptions.set(k, v);
                    stagedQuestions.clear();
                    stagedOptions.clear();
                    inTx = false;
                    return { rows: [], rowCount: 0 };
                }
                if (s === 'ROLLBACK') {
                    stagedQuestions.clear();
                    stagedOptions.clear();
                    inTx = false;
                    return { rows: [], rowCount: 0 };
                }
                if (s.startsWith('INSERT INTO BANK_QUESTIONS')) {
                    const id = nextId++;
                    const row = {
                        id,
                        class_id: params[0],
                        created_by: params[1],
                        question_type: params[2],
                        content: params[3],
                        explanation: params[4],
                        default_points: params[5],
                        difficulty: params[6],
                        chapter: params[7],
                        tags: params[8],
                        creator_name: 'GV Test',
                        used_in_exams_count: 0,
                    };
                    if (inTx)
                        stagedQuestions.set(id, row);
                    else
                        committedQuestions.set(id, row);
                    return { rows: [{ id }], rowCount: 1 };
                }
                if (s.startsWith('UPDATE BANK_QUESTIONS')) {
                    const id = params[0];
                    const existing = (inTx ? stagedQuestions.get(id) : undefined) ?? committedQuestions.get(id);
                    if (!existing)
                        return { rows: [], rowCount: 0 };
                    const updatedRow = {
                        ...existing,
                        question_type: params[1],
                        content: params[2],
                        explanation: params[3],
                        default_points: params[4],
                        difficulty: params[5],
                        chapter: params[6],
                        tags: params[7],
                    };
                    if (inTx)
                        stagedQuestions.set(id, updatedRow);
                    else
                        committedQuestions.set(id, updatedRow);
                    return { rows: [], rowCount: 1 };
                }
                if (s.startsWith('DELETE FROM BANK_QUESTION_OPTIONS')) {
                    const qId = params[0];
                    if (inTx)
                        stagedOptions.set(qId, []);
                    else
                        committedOptions.set(qId, []);
                    return { rows: [], rowCount: 0 };
                }
                if (s.startsWith('INSERT INTO BANK_QUESTION_OPTIONS')) {
                    const opts = [];
                    for (let i = 0; i < params.length; i += 4) {
                        opts.push({
                            id: i / 4 + 1,
                            question_id: params[i],
                            content: params[i + 1],
                            is_correct: params[i + 2],
                            position: params[i + 3],
                        });
                    }
                    const qId = params[0];
                    if (inTx)
                        stagedOptions.set(qId, opts);
                    else
                        committedOptions.set(qId, opts);
                    return { rows: [], rowCount: opts.length };
                }
                if (s.includes('FROM BANK_QUESTIONS')) {
                    const id = params[0];
                    // Connection ngoài transaction chỉ thấy dữ liệu đã COMMIT!
                    const row = inTx
                        ? stagedQuestions.get(id) ?? committedQuestions.get(id)
                        : committedQuestions.get(id);
                    return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
                }
                if (s.includes('FROM BANK_QUESTION_OPTIONS')) {
                    const id = params[0];
                    const rows = inTx
                        ? stagedOptions.get(id) ?? committedOptions.get(id) ?? []
                        : committedOptions.get(id) ?? [];
                    return { rows, rowCount: rows.length };
                }
                return { rows: [], rowCount: 0 };
            },
        };
    };
    try {
        // 1. Tạo câu hỏi tự luận (giống hệt ảnh chụp lỗi của người dùng)
        const essay = await examService.createBankQuestion(1, 2, {
            questionType: 'essay',
            content: '  Trình bày cơ chế bắt tay 3 bước TCP  ',
            explanation: 'SYN -> SYN-ACK -> ACK',
            defaultPoints: 2,
            difficulty: 'medium',
            chapter: 'Chương 1: Tổng quan',
            // dù gửi kèm options rác, essay phải tự làm sạch về []
            options: [{ content: 'rác', isCorrect: true }],
        });
        strict_1.default.equal(essay.id, 41);
        strict_1.default.equal(essay.content, 'Trình bày cơ chế bắt tay 3 bước TCP');
        strict_1.default.deepEqual(essay.options, []);
        // 2. Tạo câu hỏi trắc nghiệm & cập nhật lại
        const mcq = await examService.createBankQuestion(1, 2, {
            questionType: 'single_choice',
            content: 'Giao thức nào hướng kết nối?',
            options: [
                { content: 'TCP', isCorrect: true },
                { content: 'UDP', isCorrect: false },
                { content: '   ', isCorrect: false },
            ],
        });
        strict_1.default.equal(mcq.options.length, 2);
        strict_1.default.equal(mcq.options[0].content, 'TCP');
        const updated = await examService.updateBankQuestion(mcq.id, {
            questionType: 'multiple_choice',
            content: 'Chọn các giao thức tầng Giao vận:',
            options: [
                { content: 'TCP', is_correct: true },
                { content: 'UDP', is_correct: true },
                { content: 'IP', is_correct: false },
            ],
        });
        strict_1.default.equal(updated.question_type, 'multiple_choice');
        strict_1.default.equal(updated.options.length, 3);
        // 3. Nhập hàng loạt từ JSON xuất ra (snake_case)
        const imported = await examService.importBankQuestions(1, 2, [
            {
                question_type: 'essay',
                content: 'Câu tự luận nhập từ JSON',
                default_points: 1.5,
                difficulty: 'hard',
            },
            {
                question_type: 'single_choice',
                content: 'HTTP mặc định dùng cổng nào?',
                default_points: 1,
                options: [
                    { content: '80', is_correct: true },
                    { content: '443', is_correct: false },
                ],
            },
        ]);
        strict_1.default.equal(imported.importedCount, 2);
        // 4. Báo lỗi chính xác số thứ tự câu nếu JSON lỗi
        await strict_1.default.rejects(() => examService.importBankQuestions(1, 2, [
            { question_type: 'essay', content: 'Hợp lệ' },
            { question_type: 'single_choice', content: 'Thiếu đáp án', options: [] },
        ]), /Câu #2:/);
    }
    finally {
        db.pool.connect = origConnect;
    }
});
(0, node_test_1.test)('Export & SubmitReason: map đúng 4 mã submit_reason và chống CSV formula injection + kèm UTF-8 BOM', () => {
    strict_1.default.equal(exportService.formatSubmitReasonVi('time_up'), 'Tự động nộp khi hết thời gian');
    strict_1.default.equal(exportService.formatSubmitReasonVi('proctoring'), 'Tự động nộp do vượt ngưỡng vi phạm AI');
    strict_1.default.equal(exportService.formatSubmitReasonVi('lecturer'), 'Giảng viên thu bài trực tiếp');
    strict_1.default.equal(exportService.formatSubmitReasonVi('manual'), 'Thí sinh chủ động nộp bài');
    const csvBuf = exportService.toCsvBuffer([
        ['Mã SV', 'Ghi chú'],
        ['SV01', '=HYPERLINK("http://evil")'],
        ['SV02', 'Có dấu phẩy, và "ngoặc kép"'],
    ]);
    const text = csvBuf.toString('utf8');
    strict_1.default.equal(text.startsWith('\uFEFF'), true, 'Phải có UTF-8 BOM cho Excel');
    strict_1.default.ok(text.includes("'=HYPERLINK"), 'Phải escape ký tự công thức =');
    strict_1.default.ok(text.includes('"Có dấu phẩy, và ""ngoặc kép"""'));
});
(0, node_test_1.test)('Answer File Storage: lọc đuôi file, làm sạch tên file, lưu/đọc/xóa và chống path traversal', async () => {
    // 1. Chặn định dạng nguy hiểm (.exe, .bat, không có đuôi)
    strict_1.default.throws(() => storageService.sanitizeAnswerFileName('malware.exe'), /không được hỗ trợ/);
    strict_1.default.throws(() => storageService.sanitizeAnswerFileName('README'), /không được hỗ trợ/);
    // 2. Làm sạch tên file tiếng Việt & ký tự lạ
    const clean = storageService.sanitizeAnswerFileName('../../Bài tập_1 (Final).py');
    strict_1.default.equal(clean.ext, '.py');
    strict_1.default.equal(clean.safeName, 'Bài_tập_1_Final_.py');
    // 3. Lưu, đọc lại và xóa file bài làm thật trong private-uploads/answer-files
    const payload = Buffer.from('def solve():\n    return 42\n', 'utf8');
    const saved = await storageService.saveAttemptAnswerFile(999999, 12, 'solution.py', payload);
    try {
        strict_1.default.ok(saved.relPath.startsWith('answer-files/999999/'));
        strict_1.default.equal(storageService.extractOriginalAnswerFileName(saved.relPath), 'solution.py');
        const loaded = await storageService.readAttemptAnswerFile(saved.relPath);
        strict_1.default.equal(loaded.fileName, 'solution.py');
        strict_1.default.equal(loaded.buffer.toString('utf8'), payload.toString('utf8'));
    }
    finally {
        await storageService.deleteAttemptAnswerFile(saved.relPath);
    }
    // 4. Sau khi xóa thì đọc lại phải báo lỗi
    await strict_1.default.rejects(() => storageService.readAttemptAnswerFile(saved.relPath));
});
(0, node_test_1.test)('Face Profile & Attendance: chuẩn hóa L2 trung bình 4 ảnh, kiểm tra đồng nhất khuôn mặt và lưu/xóa ảnh riêng tư', async () => {
    // 1. Tạo 4 vector 512 chiều cùng hướng (cùng 1 người ở 4 góc chụp nhẹ)
    const base = new Array(512).fill(0).map((_, i) => (i % 2 === 0 ? 1 : 0.5));
    const e1 = base.map((v, i) => v + (i === 0 ? 0.05 : 0));
    const e2 = base.map((v, i) => v + (i === 1 ? 0.04 : 0));
    const e3 = base.map((v, i) => v + (i === 2 ? -0.04 : 0));
    const e4 = base.map((v, i) => v + (i === 3 ? 0.03 : 0));
    const consistencyOk = faceProfileService.checkIntraProfileConsistency([e1, e2, e3, e4]);
    strict_1.default.equal(consistencyOk.ok, true);
    strict_1.default.ok(consistencyOk.minSim > 0.95);
    const meanEmb = faceProfileService.computeNormalizedMeanEmbedding([e1, e2, e3, e4]);
    strict_1.default.equal(meanEmb.length, 512);
    // Độ dài L2 của vector trung bình sau chuẩn hóa phải xấp xỉ 1.0
    const normSq = meanEmb.reduce((s, v) => s + v * v, 0);
    strict_1.default.ok(Math.abs(Math.sqrt(normSq) - 1) < 1e-3);
    // 2. Nếu có 1 ảnh người khác hoàn toàn (trực giao / ngược hướng) => checkIntraProfileConsistency phát hiện ngay
    const impostor = new Array(512).fill(0).map((_, i) => (i % 2 === 0 ? -1 : -0.5));
    const consistencyBad = faceProfileService.checkIntraProfileConsistency([e1, e2, impostor, e4]);
    strict_1.default.equal(consistencyBad.ok, false);
    strict_1.default.deepEqual(consistencyBad.badPair, [1, 3]);
    // 3. Lưu và xóa thư mục 4 ảnh hồ sơ khuôn mặt trong private-uploads/face-profiles/<userId>
    const dummyJpg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    const p1 = await storageService.saveFaceProfilePhoto(888888, 1, dummyJpg);
    strict_1.default.ok(p1.startsWith('face-profiles/888888/step-1-'));
    const readBack = await storageService.readEvidenceImage(p1);
    strict_1.default.equal(readBack.length, dummyJpg.length);
    await storageService.deleteUserFaceProfileDir(888888);
    await strict_1.default.rejects(() => storageService.readEvidenceImage(p1));
    // 4. Quy tắc trạng thái hiệu lực điểm danh (chỉnh tay Có mặt / Có phép / Vắng)
    strict_1.default.equal(attendanceService.computeEffectiveStatus({ status: 'manual', sub_status: 'manual_present' }), 'present');
    strict_1.default.equal(attendanceService.computeEffectiveStatus({ status: 'manual', sub_status: 'excused' }), 'present');
    strict_1.default.equal(attendanceService.computeEffectiveStatus({ status: 'manual', sub_status: 'manual_absent' }), 'absent');
    strict_1.default.equal(attendanceService.STRICTNESS_THRESHOLDS.balanced, 0.45);
});
(0, node_test_1.test)('AI Text Extract & Chunker: nhận diện tiêu đề chương, chia chunk có overlap và phát hiện PDF scan / định dạng không hỗ trợ', async () => {
    strict_1.default.equal(aiChunker.detectHeadingLine('Chương 1: Tổng quan về Cơ sở dữ liệu'), 'Chương 1: Tổng quan về Cơ sở dữ liệu');
    strict_1.default.equal(aiChunker.detectHeadingLine('1.2. Mô hình thực thể kết hợp'), '1.2. Mô hình thực thể kết hợp');
    strict_1.default.equal(aiChunker.detectHeadingLine('Đây là một câu văn bình thường kết thúc bằng dấu chấm.'), null);
    const samplePages = [
        {
            page: 1,
            text: 'Chương 1: Lập trình Socket\n\nSocket là giao diện lập trình ứng dụng mạng cho phép các tiến trình giao tiếp qua TCP hoặc UDP.\n\n' +
                'Giao thức TCP hướng kết nối, đảm bảo truyền tin cậy và đúng thứ tự gói tin. '.repeat(25),
        },
        {
            page: 2,
            text: 'Chương 2: Giao thức UDP\n\nUDP là giao thức phi kết nối, tốc độ nhanh và độ trễ thấp, phù hợp truyền đa phương tiện.',
        },
    ];
    const chunks = aiChunker.chunkDocumentPages(samplePages, '2/1788439832925-Bài giảng mạng.pdf', {
        targetTokens: 200,
        overlapTokens: 40,
    });
    strict_1.default.ok(chunks.length >= 2, 'Phải tách thành nhiều chunk khi vượt targetTokens');
    strict_1.default.equal(chunks[0].heading, 'Chương 1: Lập trình Socket');
    strict_1.default.ok(chunks[0].embedInput.includes('[Bài giảng mạng.pdf – Mục: Chương 1: Lập trình Socket'));
    strict_1.default.ok(chunks.some((c) => c.heading === 'Chương 2: Giao thức UDP'));
    // Kiểm tra định dạng không hỗ trợ
    const unsup = await aiTextExtract.extractDocumentPages(Buffer.from('fake'), 'archive.zip');
    strict_1.default.equal(unsup.status, 'unsupported');
    // Kiểm tra phát hiện PDF ảnh scan (không có lớp chữ)
    const emptyPdf = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Page >> endobj\n%%EOF', 'latin1');
    const scanned = await aiTextExtract.extractDocumentPages(emptyPdf, 'scan.pdf');
    strict_1.default.equal(scanned.status, 'scanned_pdf');
    strict_1.default.equal(scanned.errorCode, 'scanned_pdf');
});
(0, node_test_1.test)('AI VectorStore & pgvector: chuẩn hóa L2 vector 768 chiều, kết hợp Hybrid RRF và trích dẫn RAG', () => {
    const rawVec = [3, 4, ...new Array(766).fill(0)];
    const lit = aiSchema.toPgVectorLiteral(rawVec, 768);
    strict_1.default.ok(lit.startsWith('[0.6,0.8,0,'));
    const parsed = aiSchema.parsePgVectorLiteral(lit);
    strict_1.default.ok(parsed);
    strict_1.default.equal(parsed.length, 768);
    strict_1.default.ok(Math.abs(aiSchema.cosineSim(parsed, parsed) - 1) < 1e-4);
    const vecHits = [
        {
            chunkId: 10,
            docId: 1,
            fileName: '2/1700000000000-Giao_trinh.pdf',
            chunkIndex: 0,
            heading: 'Chương 1',
            pageFrom: 5,
            pageTo: 6,
            content: 'Khóa chính xác định duy nhất một bản ghi.',
            tokenCount: 50,
            vectorSim: 0.82,
        },
        {
            chunkId: 11,
            docId: 1,
            fileName: '2/1700000000000-Giao_trinh.pdf',
            chunkIndex: 1,
            heading: 'Chương 1',
            pageFrom: 7,
            pageTo: 7,
            content: 'Khóa ngoại tham chiếu tới khóa chính của bảng khác.',
            tokenCount: 50,
            vectorSim: 0.78,
        },
    ];
    const ftsHits = [
        {
            chunkId: 11,
            docId: 1,
            fileName: '2/1700000000000-Giao_trinh.pdf',
            chunkIndex: 1,
            heading: 'Chương 1',
            pageFrom: 7,
            pageTo: 7,
            content: 'Khóa ngoại tham chiếu tới khóa chính của bảng khác.',
            tokenCount: 50,
            ftsScore: 0.9,
        },
        {
            chunkId: 20,
            docId: 2,
            fileName: '2/1700000000000-Slide_CSDL.pptx',
            chunkIndex: 0,
            heading: 'Slide 3',
            pageFrom: 3,
            pageTo: 3,
            content: 'Ví dụ ràng buộc toàn vẹn tham chiếu.',
            tokenCount: 40,
            ftsScore: 0.5,
        },
    ];
    const merged = aiVectorStore.mergeHybridResultsRRF(vecHits, ftsHits, 3);
    strict_1.default.equal(merged.length, 3);
    // Chunk #11 xuất hiện ở cả Vector lẫn FTS nên phải đứng đầu bảng xếp hạng RRF
    strict_1.default.equal(merged[0].chunkId, 11);
    strict_1.default.equal(merged[0].displayFileName, 'Giao_trinh.pdf');
    const citations = aiRagService.buildCitationsFromRetrievedChunks('Khóa ngoại dùng để tham chiếu tới khóa chính [1] và đảm bảo toàn vẹn tham chiếu [3].', merged);
    strict_1.default.deepEqual(citations.map((c) => c.n), [1, 3]);
});
(0, node_test_1.test)('AI Question Generation & Gemini Client: chuẩn hóa ma trận 3x3, kiểm tra căn cứ trích dẫn, parse JSON và stream SSE', async () => {
    // 1. Ma trận 3x3 (Một đáp án + Nhiều đáp án + Tự luận)
    const cfg = aiQuestionGen.normalizeJobConfig({
        matrix: {
            single_choice: { easy: 2, medium: 2, hard: 1 },
            multiple_choice: { easy: 1, medium: 0, hard: 1 },
            essay: { easy: 0, medium: 1, hard: 0 },
        },
        optionCount: 4,
        chapter: 'Chương 2',
        verify: false,
    });
    strict_1.default.equal(cfg.totalRequested, 8);
    strict_1.default.equal(cfg.verify, false);
    // Vượt 50 câu phải ném lỗi 400
    strict_1.default.throws(() => aiQuestionGen.normalizeJobConfig({
        matrix: {
            single_choice: { easy: 30, medium: 25, hard: 0 },
            multiple_choice: { easy: 0, medium: 0, hard: 0 },
            essay: { easy: 0, medium: 0, hard: 0 },
        },
    }), /tối đa là 50 câu/);
    // 2. Validate bản nháp trắc nghiệm và tự luận + kiểm tra căn cứ trích dẫn (grounding)
    const chunksMap = new Map([
        [
            101,
            {
                chunkId: 101,
                docId: 5,
                fileName: '2/1700000000000-Mang_may_tinh.pdf',
                displayFileName: 'Mang_may_tinh.pdf',
                heading: 'Chương 3: Giao thức tầng giao vận',
                pageFrom: 12,
                pageTo: 13,
                content: 'Giao thức TCP thực hiện bắt tay ba bước (three-way handshake) gồm SYN, SYN-ACK và ACK trước khi truyền dữ liệu.',
            },
        ],
    ]);
    const fallbackChunks = Array.from(chunksMap.values());
    const mcqDraft = aiQuestionGen.validateAndNormalizeAiDraft({
        questionType: 'single_choice',
        difficulty: 'easy',
        content: 'Giao thức TCP sử dụng cơ chế nào để thiết lập kết nối?',
        options: [
            { content: 'Bắt tay ba bước (SYN, SYN-ACK, ACK)', isCorrect: true },
            { content: 'Truyền quảng bá trực tiếp không kết nối', isCorrect: false },
            { content: 'Định tuyến động theo trạng thái liên kết', isCorrect: false },
            { content: 'Phân giải tên miền đệ quy', isCorrect: false },
        ],
        explanation: 'TCP dùng cơ chế three-way handshake gồm SYN, SYN-ACK và ACK.',
        sourceChunkIds: [101],
        sourceQuote: 'Giao thức TCP thực hiện bắt tay ba bước (three-way handshake) gồm SYN, SYN-ACK và ACK',
    }, 'single_choice', chunksMap, fallbackChunks, cfg);
    strict_1.default.equal(mcqDraft.qualityFlags.length, 0, 'Trích dẫn khớp tài liệu thì không bị gắn cờ ungrounded');
    strict_1.default.equal(mcqDraft.options.filter((o) => o.isCorrect).length, 1);
    const essayDraft = aiQuestionGen.validateAndNormalizeAiDraft({
        questionType: 'essay',
        difficulty: 'medium',
        content: 'Hãy phân tích quá trình bắt tay ba bước của giao thức TCP.',
        options: [],
        explanation: 'Đáp án mẫu: Nêu đủ 3 bước SYN (0.5đ), SYN-ACK (0.5đ), ACK (0.5đ).',
        sourceChunkIds: [101],
        sourceQuote: 'Trích dẫn hoàn toàn không có trong đoạn văn bản gốc của giáo trình',
    }, 'essay', chunksMap, fallbackChunks, cfg);
    strict_1.default.equal(essayDraft.questionType, 'essay');
    strict_1.default.ok(essayDraft.qualityFlags.includes('ungrounded'), 'Trích dẫn sai lệch phải bị gắn cờ ungrounded');
    // 3. Kiểm tra safeParseJson chịu được khối markdown ```json ... ```
    const parsedJson = aiGeminiClient.safeParseJson('```json\n{"questions": [1, 2, 3]}\n```');
    strict_1.default.deepEqual(parsedJson.questions, [1, 2, 3]);
    // 4. Kiểm tra Gemini Client embedBatch (768 chiều chuẩn hóa L2) & streamGenerateText (SSE)
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    aiGeminiClient.setGeminiFetchForTest(async (input) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes(':batchEmbedContents')) {
            return jsonResponse(200, {
                embeddings: [
                    { values: [3, 4, ...new Array(766).fill(0)] },
                ],
            });
        }
        if (url.includes(':streamGenerateContent')) {
            const ssePayload = 'data: ' +
                JSON.stringify({
                    candidates: [{ content: { parts: [{ text: 'Khóa ngoại ' }] } }],
                }) +
                '\n\n' +
                'data: ' +
                JSON.stringify({
                    candidates: [{ content: { parts: [{ text: 'tham chiếu tới khóa chính [1].' }] } }],
                    usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 18 },
                }) +
                '\n\n';
            return new Response(ssePayload, {
                status: 200,
                headers: { 'content-type': 'text/event-stream' },
            });
        }
        return jsonResponse(200, {});
    });
    try {
        const embRes = await aiGeminiClient.embedBatch(['Khóa ngoại là gì?']);
        strict_1.default.equal(embRes.embeddings.length, 1);
        strict_1.default.equal(embRes.embeddings[0].length, 768);
        strict_1.default.equal(embRes.embeddings[0][0], 0.6);
        strict_1.default.equal(embRes.embeddings[0][1], 0.8);
        const deltas = [];
        const streamRes = await aiGeminiClient.streamGenerateText({
            contents: [{ role: 'user', parts: [{ text: 'Hỏi' }] }],
            onDelta: (d) => deltas.push(d),
        });
        strict_1.default.equal(streamRes.fullText, 'Khóa ngoại tham chiếu tới khóa chính [1].');
        strict_1.default.equal(deltas.length, 2);
        strict_1.default.equal(streamRes.tokensIn, 120);
        strict_1.default.equal(streamRes.tokensOut, 18);
    }
    finally {
        aiGeminiClient.setGeminiFetchForTest(null);
        if (prevKey === undefined)
            delete process.env.GEMINI_API_KEY;
        else
            process.env.GEMINI_API_KEY = prevKey;
    }
});
(0, node_test_1.test)('trừ điểm vi phạm hậu kiểm: preset (-25%, -50%, 0đ), điểm trừ tùy chỉnh & không âm', () => {
    strict_1.default.equal(gradingService.resolvePenaltyScore(8, 'none'), 0);
    strict_1.default.equal(gradingService.resolvePenaltyScore(8, 'percent_25'), 2);
    strict_1.default.equal(gradingService.resolvePenaltyScore(8, 'percent_50'), 4);
    strict_1.default.equal(gradingService.resolvePenaltyScore(8, 'zero'), 8);
    strict_1.default.equal(gradingService.resolvePenaltyScore(8, 'custom', 1.75), 1.75);
    strict_1.default.equal(gradingService.computeFinalScore(8, 1.75), 6.25);
    strict_1.default.equal(gradingService.computeFinalScore(3, 5), 0);
    strict_1.default.throws(() => gradingService.resolvePenaltyScore(8, 'custom', -1));
    strict_1.default.throws(() => gradingService.resolvePenaltyScore(8, 'custom', Number.NaN));
});
//# sourceMappingURL=ai-contract.test.js.map