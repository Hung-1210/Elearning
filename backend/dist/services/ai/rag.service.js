"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listRagConversations = listRagConversations;
exports.createRagConversation = createRagConversation;
exports.updateRagConversation = updateRagConversation;
exports.deleteRagConversation = deleteRagConversation;
exports.getRagConversationMessages = getRagConversationMessages;
exports.setRagMessageFeedback = setRagMessageFeedback;
exports.getSuggestedQuestionsForClass = getSuggestedQuestionsForClass;
exports.buildCitationsFromRetrievedChunks = buildCitationsFromRetrievedChunks;
exports.streamRagChatResponse = streamRagChatResponse;
exports.mapAiErrorToHttp = mapAiErrorToHttp;
// src/services/ai/rag.service.ts
const database_js_1 = require("../../config/database.js");
const http_error_js_1 = require("../../utils/http-error.js");
const chunker_js_1 = require("./chunker.js");
const gemini_client_js_1 = require("./gemini.client.js");
const ingestion_service_js_1 = require("./ingestion.service.js");
const prompts_js_1 = require("./prompts.js");
const quota_js_1 = require("./quota.js");
const schema_js_1 = require("./schema.js");
const vector_store_js_1 = require("./vector-store.js");
const suggestedCache = new Map();
async function ensureConversationOwner(conversationId, userId) {
    await (0, schema_js_1.ensureAiRagTables)();
    const conv = await (0, database_js_1.queryOne)(`SELECT rc.id, rc.class_id, rc.user_id, rc.title, rc.doc_scope, c.name AS class_name
       FROM rag_conversations rc
       JOIN classes c ON c.id = rc.class_id
      WHERE rc.id = $1`, [conversationId]);
    if (!conv) {
        throw new http_error_js_1.HttpError(404, 'Không tìm thấy cuộc trò chuyện');
    }
    if (Number(conv.user_id) !== Number(userId)) {
        throw new http_error_js_1.HttpError(403, 'Bạn không có quyền truy cập cuộc trò chuyện này');
    }
    return conv;
}
async function listRagConversations(classId, userId, isLecturer) {
    await (0, schema_js_1.ensureAiRagTables)();
    const examLock = await (0, quota_js_1.checkStudentActiveExamLock)(userId, classId, isLecturer);
    const rows = await (0, database_js_1.query)(`SELECT id, class_id, user_id, title, doc_scope, created_at, updated_at
       FROM rag_conversations
      WHERE class_id = $1 AND user_id = $2
      ORDER BY updated_at DESC
      LIMIT 50`, [classId, userId]);
    return {
        examLock,
        conversations: rows.map((r) => ({
            id: Number(r.id),
            classId: Number(r.class_id),
            userId: Number(r.user_id),
            title: String(r.title),
            docScope: Array.isArray(r.doc_scope) ? r.doc_scope.map(Number) : null,
            createdAt: new Date(r.created_at).toISOString(),
            updatedAt: new Date(r.updated_at).toISOString(),
        })),
    };
}
async function createRagConversation(classId, userId, input) {
    await (0, schema_js_1.ensureAiRagTables)();
    const title = (input?.title ?? '').trim().slice(0, 200) || 'Cuộc trò chuyện mới';
    const docScope = Array.isArray(input?.docScope) && input.docScope.length > 0
        ? input.docScope.map(Number).filter((n) => Number.isInteger(n) && n > 0)
        : null;
    const row = await (0, database_js_1.queryOne)(`INSERT INTO rag_conversations (class_id, user_id, title, doc_scope)
     VALUES ($1, $2, $3, $4)
     RETURNING id, class_id, user_id, title, doc_scope, created_at, updated_at`, [classId, userId, title, docScope]);
    return {
        id: Number(row.id),
        classId: Number(row.class_id),
        userId: Number(row.user_id),
        title: String(row.title),
        docScope: Array.isArray(row.doc_scope) ? row.doc_scope.map(Number) : null,
        createdAt: new Date(row.created_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString(),
    };
}
async function updateRagConversation(conversationId, userId, input) {
    const conv = await ensureConversationOwner(conversationId, userId);
    const newTitle = input.title !== undefined ? input.title.trim().slice(0, 200) || conv.title : conv.title;
    const newScope = input.docScope !== undefined
        ? Array.isArray(input.docScope) && input.docScope.length > 0
            ? input.docScope.map(Number).filter((n) => Number.isInteger(n) && n > 0)
            : null
        : conv.doc_scope;
    const row = await (0, database_js_1.queryOne)(`UPDATE rag_conversations
        SET title = $2,
            doc_scope = $3,
            updated_at = NOW()
      WHERE id = $1
      RETURNING id, class_id, user_id, title, doc_scope, created_at, updated_at`, [conversationId, newTitle, newScope]);
    return {
        id: Number(row.id),
        classId: Number(row.class_id),
        userId: Number(row.user_id),
        title: String(row.title),
        docScope: Array.isArray(row.doc_scope) ? row.doc_scope.map(Number) : null,
        createdAt: new Date(row.created_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString(),
    };
}
async function deleteRagConversation(conversationId, userId) {
    await ensureConversationOwner(conversationId, userId);
    await (0, database_js_1.query)('DELETE FROM rag_conversations WHERE id = $1', [conversationId]);
    return { deleted: true };
}
async function getRagConversationMessages(conversationId, userId) {
    const conv = await ensureConversationOwner(conversationId, userId);
    // Dọn các tin nhắn user bị mồ côi (không có câu trả lời assistant kế tiếp do lỗi trước đây)
    await (0, database_js_1.query)(`DELETE FROM rag_messages m1
      WHERE m1.conversation_id = $1
        AND m1.role = 'user'
        AND EXISTS (
          SELECT 1 FROM rag_messages m2
           WHERE m2.conversation_id = m1.conversation_id
             AND m2.id > m1.id
        )
        AND NOT EXISTS (
          SELECT 1 FROM rag_messages m3
           WHERE m3.conversation_id = m1.conversation_id
             AND m3.id > m1.id
             AND m3.role = 'assistant'
             AND NOT EXISTS (
               SELECT 1 FROM rag_messages m4
                WHERE m4.conversation_id = m1.conversation_id
                  AND m4.id > m1.id AND m4.id < m3.id
             )
        )`, [conversationId]).catch(() => { });
    const rows = await (0, database_js_1.query)(`SELECT id, conversation_id, role, content, citations, grounded,
            tokens_in, tokens_out, latency_ms, feedback, created_at
       FROM rag_messages
      WHERE conversation_id = $1
      ORDER BY created_at ASC, id ASC`, [conversationId]);
    return {
        conversation: {
            id: Number(conv.id),
            classId: Number(conv.class_id),
            title: String(conv.title),
            docScope: Array.isArray(conv.doc_scope) ? conv.doc_scope.map(Number) : null,
        },
        messages: rows.map((r) => ({
            id: Number(r.id),
            conversationId: Number(r.conversation_id),
            role: r.role,
            content: String(r.content),
            citations: Array.isArray(r.citations) ? r.citations : [],
            grounded: r.grounded !== null ? Boolean(r.grounded) : true,
            latencyMs: r.latency_ms !== null ? Number(r.latency_ms) : null,
            feedback: r.feedback !== null ? Number(r.feedback) : null,
            createdAt: new Date(r.created_at).toISOString(),
        })),
    };
}
async function setRagMessageFeedback(messageId, userId, feedback) {
    await (0, schema_js_1.ensureAiRagTables)();
    const msg = await (0, database_js_1.queryOne)(`SELECT rm.id, rc.user_id
       FROM rag_messages rm
       JOIN rag_conversations rc ON rc.id = rm.conversation_id
      WHERE rm.id = $1`, [messageId]);
    if (!msg)
        throw new http_error_js_1.HttpError(404, 'Không tìm thấy tin nhắn');
    if (Number(msg.user_id) !== Number(userId)) {
        throw new http_error_js_1.HttpError(403, 'Bạn không có quyền đánh giá tin nhắn này');
    }
    const val = feedback === 1 || feedback === -1 ? feedback : null;
    await (0, database_js_1.query)('UPDATE rag_messages SET feedback = $2 WHERE id = $1', [messageId, val]);
    return { id: messageId, feedback: val };
}
/** Lấy 4 câu hỏi gợi ý cho lớp học (có cache theo bộ tài liệu đã index). */
async function getSuggestedQuestionsForClass(classId) {
    await (0, ingestion_service_js_1.ensureClassDocsQueued)(classId);
    const sampleRows = await (0, database_js_1.query)(`SELECT dc.doc_id, d.file_name, dc.heading, dc.content
       FROM doc_chunks dc
       JOIN docs d ON d.id = dc.doc_id
       JOIN class_attach_files caf ON caf.doc_id = dc.doc_id AND caf.class_id = $1
       JOIN doc_ingestions di ON di.doc_id = dc.doc_id AND di.status = 'ready'
      WHERE dc.chunk_index <= 3
      ORDER BY dc.doc_id ASC, dc.chunk_index ASC
      LIMIT 8`, [classId]);
    if (sampleRows.length === 0) {
        return [];
    }
    const cacheKey = `${classId}:${sampleRows.map((r) => r.doc_id).join(',')}`;
    const cached = suggestedCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
        return cached.questions;
    }
    // Fallback tạo câu hỏi gợi ý từ tiêu đề chương/tên file nếu chưa có API key hoặc lỗi
    const buildFallbackSuggestions = () => {
        const suggestions = [];
        const seen = new Set();
        for (const r of sampleRows) {
            const display = (0, chunker_js_1.cleanDisplayFileName)(r.file_name).replace(/\.[^.]+$/, '');
            const candidate = r.heading
                ? `Giải thích nội dung chính phần "${r.heading}"?`
                : `Tóm tắt các khái niệm trọng tâm trong tài liệu "${display}"?`;
            if (!seen.has(candidate)) {
                seen.add(candidate);
                suggestions.push(candidate);
            }
            if (suggestions.length >= 4)
                break;
        }
        return suggestions;
    };
    if (!(0, gemini_client_js_1.isGeminiConfigured)()) {
        return buildFallbackSuggestions();
    }
    try {
        const cls = await (0, database_js_1.queryOne)('SELECT name FROM classes WHERE id = $1', [
            classId,
        ]);
        const prompt = (0, prompts_js_1.buildSuggestedQuestionsPrompt)(cls?.name || `Lớp #${classId}`, sampleRows.map((r) => ({
            fileName: (0, chunker_js_1.cleanDisplayFileName)(r.file_name),
            heading: r.heading,
            content: r.content,
        })));
        const { data } = await (0, gemini_client_js_1.generateStructuredJson)({
            prompt,
            responseSchema: prompts_js_1.SUGGESTED_QUESTIONS_SCHEMA,
            temperature: 0.4,
            thinkingBudget: 0,
            timeoutMs: 12_000,
        });
        const list = (data?.questions ?? [])
            .map((q) => String(q).trim())
            .filter((q) => q.length > 5 && q.length <= 140)
            .slice(0, 4);
        if (list.length > 0) {
            suggestedCache.set(cacheKey, {
                expiresAt: Date.now() + 30 * 60 * 1000,
                questions: list,
            });
            return list;
        }
    }
    catch {
        // Dùng fallback nếu Gemini bận
    }
    return buildFallbackSuggestions();
}
function buildCitationsFromRetrievedChunks(answerText, chunks) {
    const referencedNumbers = new Set();
    const refMatches = answerText.matchAll(/\[(\d{1,2})\]/g);
    for (const m of refMatches) {
        const n = parseInt(m[1], 10);
        if (n >= 1 && n <= chunks.length) {
            referencedNumbers.add(n);
        }
    }
    // Nếu câu trả lời không gắn [1], [2] rõ ràng nhưng có dùng ngữ cảnh, hiển thị tối đa 3 nguồn đầu tiên
    if (referencedNumbers.size === 0) {
        for (let i = 1; i <= Math.min(3, chunks.length); i++) {
            referencedNumbers.add(i);
        }
    }
    const citations = [];
    for (const n of Array.from(referencedNumbers).sort((a, b) => a - b)) {
        const c = chunks[n - 1];
        if (!c)
            continue;
        citations.push({
            n,
            chunkId: c.chunkId,
            docId: c.docId,
            fileName: c.fileName,
            displayFileName: c.displayFileName,
            pageFrom: c.pageFrom,
            pageTo: c.pageTo,
            heading: c.heading,
            snippet: c.content.slice(0, 320).trim(),
        });
    }
    return citations;
}
/** Thực thi luồng RAG Chat và bắn sự kiện SSE (meta, delta, citations, done, error). */
async function streamRagChatResponse(opts) {
    const startedAt = Date.now();
    const conv = await ensureConversationOwner(opts.conversationId, opts.userId);
    const classId = Number(conv.class_id);
    await (0, quota_js_1.assertStudentNotInActiveExam)(opts.userId, classId, opts.isLecturer);
    await (0, quota_js_1.assertChatQuota)(opts.userId, opts.isLecturer);
    const trimmedQuestion = (opts.question || '').trim();
    if (!trimmedQuestion) {
        throw new http_error_js_1.HttpError(400, 'Vui lòng nhập nội dung câu hỏi.');
    }
    if (trimmedQuestion.length > 2000) {
        throw new http_error_js_1.HttpError(400, 'Câu hỏi tối đa 2.000 ký tự.');
    }
    if (!(0, gemini_client_js_1.isGeminiConfigured)()) {
        throw new http_error_js_1.HttpError(503, 'Chưa cấu hình GEMINI_API_KEY trong backend/.env. Vui lòng thêm khóa API Gemini để sử dụng Trợ giảng AI.');
    }
    // Cập nhật doc_scope nếu người dùng đổi phạm vi tài liệu trên giao diện
    let effectiveScope = Array.isArray(conv.doc_scope)
        ? conv.doc_scope.map(Number)
        : null;
    if (opts.docScope !== undefined) {
        effectiveScope =
            Array.isArray(opts.docScope) && opts.docScope.length > 0
                ? opts.docScope.map(Number).filter((n) => Number.isInteger(n) && n > 0)
                : null;
    }
    // Kiểm tra lớp đã có ít nhất 1 tài liệu 'ready' chưa
    const readyCountRow = await (0, database_js_1.queryOne)(`SELECT COUNT(*)::text AS cnt
       FROM class_attach_files caf
       JOIN doc_ingestions di ON di.doc_id = caf.doc_id
      WHERE caf.class_id = $1 AND di.status = 'ready'`, [classId]);
    if (Number(readyCountRow?.cnt ?? 0) === 0) {
        throw new http_error_js_1.HttpError(400, 'Lớp học hiện chưa có tài liệu nào hoàn tất lập chỉ mục cho AI. Vui lòng đợi hệ thống xử lý xong hoặc đính kèm tài liệu PDF/DOCX/PPTX/TXT.');
    }
    // Lấy 6 lượt hội thoại gần nhất trước khi thêm câu hỏi mới
    const recentRows = await (0, database_js_1.query)(`SELECT role, content
       FROM rag_messages
      WHERE conversation_id = $1
      ORDER BY created_at DESC, id DESC
      LIMIT 6`, [opts.conversationId]);
    const recentTurns = recentRows.reverse();
    // Lưu tin nhắn của người dùng
    const userMsgRow = await (0, database_js_1.queryOne)(`INSERT INTO rag_messages (conversation_id, role, content)
     VALUES ($1, 'user', $2)
     RETURNING id, created_at`, [opts.conversationId, trimmedQuestion]);
    // Tự đặt tiêu đề cuộc trò chuyện theo câu hỏi đầu tiên
    const newTitle = conv.title === 'Cuộc trò chuyện mới' || !conv.title.trim()
        ? trimmedQuestion.slice(0, 75) + (trimmedQuestion.length > 75 ? '…' : '')
        : conv.title;
    await (0, database_js_1.query)(`UPDATE rag_conversations
        SET title = $2,
            doc_scope = $3,
            updated_at = NOW()
      WHERE id = $1`, [opts.conversationId, newTitle, effectiveScope]);
    opts.sendEvent('meta', {
        conversationId: opts.conversationId,
        title: newTitle,
        userMessageId: Number(userMsgRow.id),
    });
    // Bước 1: Tạo câu truy vấn tìm kiếm (nếu câu hỏi nối tiếp quá ngắn, ghép thêm câu hỏi liền trước của user)
    let standaloneQuery = trimmedQuestion;
    const lastUserTurn = [...recentTurns].reverse().find((t) => t.role === 'user');
    if (lastUserTurn &&
        trimmedQuestion.length < 40 &&
        !/^(chào|xin chào|hello|hi|lô|alo)\b/i.test(trimmedQuestion)) {
        standaloneQuery = `${lastUserTurn.content.slice(0, 120)} ${trimmedQuestion}`;
    }
    let totalTokensIn = 0;
    let totalTokensOut = 0;
    try {
        // Bước 2: Tạo embedding câu truy vấn và tìm kiếm lai (pgvector + FTS OR + RRF)
        const queryEmbedding = await (0, gemini_client_js_1.embedText)(standaloneQuery);
        let { chunks } = await (0, vector_store_js_1.hybridRetrieveClassChunks)({
            classId,
            queryText: standaloneQuery,
            queryEmbedding,
            docScope: effectiveScope,
        });
        // Nếu người dùng đang lọc 1 tài liệu cụ thể mà không có chunk nào, tự động mở rộng ra toàn bộ tài liệu lớp
        if (chunks.length === 0 && effectiveScope && effectiveScope.length > 0) {
            const retryAll = await (0, vector_store_js_1.hybridRetrieveClassChunks)({
                classId,
                queryText: standaloneQuery,
                queryEmbedding,
                docScope: null,
            });
            chunks = retryAll.chunks;
        }
        if (chunks.length === 0) {
            const ungroundedReply = 'Tài liệu lớp học hiện tại chưa có đoạn văn bản nào sẵn sàng. Vui lòng đợi hệ thống lập chỉ mục xong.';
            opts.sendEvent('delta', { text: ungroundedReply });
            opts.sendEvent('citations', { citations: [], grounded: false });
            const latencyMs = Date.now() - startedAt;
            const assistantRow = await (0, database_js_1.queryOne)(`INSERT INTO rag_messages
           (conversation_id, role, content, citations, grounded, tokens_in, tokens_out, latency_ms)
         VALUES ($1, 'assistant', $2, '[]'::jsonb, FALSE, 0, 0, $3)
         RETURNING id`, [opts.conversationId, ungroundedReply, latencyMs]);
            opts.sendEvent('done', {
                assistantMessageId: Number(assistantRow.id),
                grounded: false,
                latencyMs,
            });
            return;
        }
        // Bước 3: Gọi Gemini (giống Old backend rag: luôn đưa các đoạn tài liệu tìm được + lịch sử hội thoại cho model phân tích)
        const systemInstruction = (0, prompts_js_1.buildRagSystemPrompt)(conv.class_name, chunks);
        const geminiContents = [
            ...recentTurns.map((t) => ({
                role: (t.role === 'assistant' ? 'model' : 'user'),
                parts: [{ text: t.content.slice(0, 1200) }],
            })),
            {
                role: 'user',
                parts: [{ text: trimmedQuestion }],
            },
        ];
        const streamRes = await (0, gemini_client_js_1.streamGenerateText)({
            systemInstruction,
            contents: geminiContents,
            temperature: 0.25,
            signal: opts.signal,
            onDelta: (deltaText) => {
                opts.sendEvent('delta', { text: deltaText });
            },
        });
        totalTokensIn += streamRes.tokensIn;
        totalTokensOut += streamRes.tokensOut;
        const fullAnswer = streamRes.fullText.trim() ||
            'Tài liệu lớp học hiện tại chưa đề cập rõ nội dung này. Bạn vui lòng tham khảo thêm giảng viên.';
        const isUngroundedText = /tài liệu lớp( học)?( hiện tại)? chưa đề cập/i.test(fullAnswer);
        const grounded = !isUngroundedText;
        const citations = grounded ? buildCitationsFromRetrievedChunks(fullAnswer, chunks) : [];
        opts.sendEvent('citations', { citations, grounded });
        const latencyMs = Date.now() - startedAt;
        const assistantRow = await (0, database_js_1.queryOne)(`INSERT INTO rag_messages
         (conversation_id, role, content, citations, grounded, tokens_in, tokens_out, latency_ms)
       VALUES ($1, 'assistant', $2, $3::jsonb, $4, $5, $6, $7)
       RETURNING id`, [
            opts.conversationId,
            fullAnswer,
            JSON.stringify(citations),
            grounded,
            totalTokensIn,
            totalTokensOut,
            latencyMs,
        ]);
        await (0, quota_js_1.logAiUsage)({
            userId: opts.userId,
            classId,
            feature: 'chat',
            tokensIn: totalTokensIn,
            tokensOut: totalTokensOut,
        });
        opts.sendEvent('done', {
            assistantMessageId: Number(assistantRow.id),
            grounded,
            latencyMs,
        });
    }
    catch (err) {
        // Xóa tin nhắn user mồ côi nếu quá trình gọi AI thất bại giữa chừng (tránh bị lặp bong bóng câu hỏi không có câu trả lời như trên ảnh)
        await (0, database_js_1.query)('DELETE FROM rag_messages WHERE id = $1', [userMsgRow.id]).catch(() => { });
        throw err;
    }
}
function mapAiErrorToHttp(err) {
    if (err instanceof http_error_js_1.HttpError)
        return err;
    if (err instanceof gemini_client_js_1.GeminiApiError) {
        if (err.code === 'MISSING_API_KEY')
            return new http_error_js_1.HttpError(503, err.message);
        if (err.code === 'RATE_LIMIT' || err.code === 'QUOTA_EXCEEDED') {
            return new http_error_js_1.HttpError(429, err.message);
        }
        if (err.code === 'TIMEOUT')
            return new http_error_js_1.HttpError(504, err.message);
        return new http_error_js_1.HttpError(502, err.message);
    }
    return new http_error_js_1.HttpError(500, err?.message || 'Lỗi máy chủ khi xử lý AI');
}
//# sourceMappingURL=rag.service.js.map