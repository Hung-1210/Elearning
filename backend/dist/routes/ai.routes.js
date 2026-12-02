"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// src/routes/ai.routes.ts
const express_1 = require("express");
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
const class_access_middleware_js_1 = require("../middleware/class-access.middleware.js");
const ingestion_service_js_1 = require("../services/ai/ingestion.service.js");
const question_gen_service_js_1 = require("../services/ai/question-gen.service.js");
const rag_service_js_1 = require("../services/ai/rag.service.js");
const http_error_js_1 = require("../utils/http-error.js");
const router = (0, express_1.Router)();
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
// ===========================================================================
// 1. TRẠNG THÁI LẬP CHỈ MỤC TÀI LIỆU LỚP HỌC & GỢI Ý CÂU HỎI
// ===========================================================================
router.get('/classes/:classId/ai/docs-status', auth_middleware_js_1.requireLogin, class_access_middleware_js_1.requireClassMembership, async (req, res) => {
    try {
        const classId = Number(req.params.classId);
        const data = await (0, ingestion_service_js_1.getClassDocsAiStatus)(classId);
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.post('/ai/docs/:docId/reindex', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const docId = Number(req.params.docId);
        const data = await (0, ingestion_service_js_1.reindexDocumentForLecturer)(req.user.userId, docId);
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.get('/classes/:classId/ai/suggested-questions', auth_middleware_js_1.requireLogin, class_access_middleware_js_1.requireClassMembership, async (req, res) => {
    try {
        const classId = Number(req.params.classId);
        const questions = await (0, rag_service_js_1.getSuggestedQuestionsForClass)(classId);
        ok(res, { questions });
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
// ===========================================================================
// 2. RAG CHAT HỎI ĐÁP TÀI LIỆU LỚP HỌC (SV & GV)
// ===========================================================================
router.get('/classes/:classId/rag/conversations', auth_middleware_js_1.requireLogin, class_access_middleware_js_1.requireClassMembership, async (req, res) => {
    try {
        const classId = Number(req.params.classId);
        const data = await (0, rag_service_js_1.listRagConversations)(classId, req.user.userId, Boolean(req.user.isLecturer));
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.post('/classes/:classId/rag/conversations', auth_middleware_js_1.requireLogin, class_access_middleware_js_1.requireClassMembership, async (req, res) => {
    try {
        const classId = Number(req.params.classId);
        const data = await (0, rag_service_js_1.createRagConversation)(classId, req.user.userId, req.body);
        ok(res, data, 201);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.patch('/rag/conversations/:id', auth_middleware_js_1.requireLogin, async (req, res) => {
    try {
        const convId = Number(req.params.id);
        const data = await (0, rag_service_js_1.updateRagConversation)(convId, req.user.userId, req.body);
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.delete('/rag/conversations/:id', auth_middleware_js_1.requireLogin, async (req, res) => {
    try {
        const convId = Number(req.params.id);
        const data = await (0, rag_service_js_1.deleteRagConversation)(convId, req.user.userId);
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.get('/rag/conversations/:id/messages', auth_middleware_js_1.requireLogin, async (req, res) => {
    try {
        const convId = Number(req.params.id);
        const data = await (0, rag_service_js_1.getRagConversationMessages)(convId, req.user.userId);
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.patch('/rag/messages/:id/feedback', auth_middleware_js_1.requireLogin, async (req, res) => {
    try {
        const msgId = Number(req.params.id);
        const feedback = req.body?.feedback === 1 || req.body?.feedback === -1 ? req.body.feedback : null;
        const data = await (0, rag_service_js_1.setRagMessageFeedback)(msgId, req.user.userId, feedback);
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
// Endpoint SSE stream câu trả lời RAG Chat
router.post('/rag/conversations/:id/chat', auth_middleware_js_1.requireLogin, async (req, res) => {
    const convId = Number(req.params.id);
    const abortController = new AbortController();
    req.on('close', () => {
        if (!res.writableEnded) {
            abortController.abort();
        }
    });
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    const sendEvent = (event, data) => {
        if (res.writableEnded)
            return;
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };
    try {
        await (0, rag_service_js_1.streamRagChatResponse)({
            conversationId: convId,
            userId: req.user.userId,
            isLecturer: Boolean(req.user.isLecturer),
            question: String(req.body?.question ?? ''),
            docScope: req.body?.docScope,
            signal: abortController.signal,
            sendEvent,
        });
    }
    catch (err) {
        const httpErr = (0, rag_service_js_1.mapAiErrorToHttp)(err);
        sendEvent('error', {
            status: httpErr.status,
            message: httpErr.message,
        });
    }
    finally {
        if (!res.writableEnded) {
            res.end();
        }
    }
});
// ===========================================================================
// 3. TẠO CÂU HỎI BẰNG AI & DUYỆT VÀO NGÂN HÀNG CÂU HỎI (GIẢNG VIÊN)
// ===========================================================================
router.post('/classes/:classId/ai/question-jobs', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, class_access_middleware_js_1.requireClassOwnership, async (req, res) => {
    try {
        const classId = Number(req.params.classId);
        const data = await (0, question_gen_service_js_1.createQuestionGenerationJob)(classId, req.user.userId, req.body);
        ok(res, data, 201);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.get('/classes/:classId/ai/question-jobs', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, class_access_middleware_js_1.requireClassOwnership, async (req, res) => {
    try {
        const classId = Number(req.params.classId);
        const data = await (0, question_gen_service_js_1.listClassQuestionJobs)(classId, req.user.userId);
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.get('/ai/question-jobs/:jobId', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const jobId = Number(req.params.jobId);
        const data = await (0, question_gen_service_js_1.getQuestionJobDetails)(jobId, req.user.userId);
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.post('/ai/question-jobs/:jobId/cancel', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const jobId = Number(req.params.jobId);
        const data = await (0, question_gen_service_js_1.cancelQuestionJob)(jobId, req.user.userId);
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.put('/ai/question-drafts/:id', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const draftId = Number(req.params.id);
        const data = await (0, question_gen_service_js_1.updateQuestionDraft)(draftId, req.user.userId, req.body);
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.post('/ai/question-drafts/accept', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const draftIds = Array.isArray(req.body?.draftIds) ? req.body.draftIds : [];
        const data = await (0, question_gen_service_js_1.acceptQuestionDrafts)(req.user.userId, draftIds);
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.post('/ai/question-drafts/discard', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const draftIds = Array.isArray(req.body?.draftIds) ? req.body.draftIds : [];
        const data = await (0, question_gen_service_js_1.discardQuestionDrafts)(req.user.userId, draftIds);
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
router.post('/ai/question-drafts/:id/regenerate', auth_middleware_js_1.requireLogin, auth_middleware_js_1.requireLecturer, async (req, res) => {
    try {
        const draftId = Number(req.params.id);
        const data = await (0, question_gen_service_js_1.regenerateSingleDraft)(draftId, req.user.userId);
        ok(res, data);
    }
    catch (err) {
        (0, http_error_js_1.sendError)(res, (0, rag_service_js_1.mapAiErrorToHttp)(err));
    }
});
exports.default = router;
//# sourceMappingURL=ai.routes.js.map