"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeJobConfig = normalizeJobConfig;
exports.verifyQuoteGroundedInChunks = verifyQuoteGroundedInChunks;
exports.validateAndNormalizeAiDraft = validateAndNormalizeAiDraft;
exports.ensureClassBankEmbeddings = ensureClassBankEmbeddings;
exports.createQuestionGenerationJob = createQuestionGenerationJob;
exports.getQuestionJobDetails = getQuestionJobDetails;
exports.listClassQuestionJobs = listClassQuestionJobs;
exports.cancelQuestionJob = cancelQuestionJob;
exports.updateQuestionDraft = updateQuestionDraft;
exports.regenerateSingleDraft = regenerateSingleDraft;
exports.acceptQuestionDrafts = acceptQuestionDrafts;
exports.discardQuestionDrafts = discardQuestionDrafts;
// src/services/ai/question-gen.service.ts
const database_js_1 = require("../../config/database.js");
const http_error_js_1 = require("../../utils/http-error.js");
const exam_service_js_1 = require("../exam/exam.service.js");
const chunker_js_1 = require("./chunker.js");
const gemini_client_js_1 = require("./gemini.client.js");
const prompts_js_1 = require("./prompts.js");
const quota_js_1 = require("./quota.js");
const schema_js_1 = require("./schema.js");
const vector_store_js_1 = require("./vector-store.js");
const cancelledJobIds = new Set();
function normalizeJobConfig(raw) {
    const clampCount = (v) => Math.max(0, Math.min(50, Math.floor(Number(v) || 0)));
    const matrix = {
        single_choice: { easy: 0, medium: 0, hard: 0 },
        multiple_choice: { easy: 0, medium: 0, hard: 0 },
        essay: { easy: 0, medium: 0, hard: 0 },
    };
    if (raw?.matrix && typeof raw.matrix === 'object') {
        for (const qt of ['single_choice', 'multiple_choice', 'essay']) {
            if (raw.matrix[qt]) {
                matrix[qt] = {
                    easy: clampCount(raw.matrix[qt].easy),
                    medium: clampCount(raw.matrix[qt].medium),
                    hard: clampCount(raw.matrix[qt].hard),
                };
            }
        }
    }
    else if (raw?.counts) {
        const types = Array.isArray(raw.questionTypes) && raw.questionTypes.length > 0
            ? raw.questionTypes.filter((t) => ['single_choice', 'multiple_choice', 'essay'].includes(t))
            : ['single_choice'];
        const primaryType = types[0] || 'single_choice';
        matrix[primaryType] = {
            easy: clampCount(raw.counts.easy),
            medium: clampCount(raw.counts.medium),
            hard: clampCount(raw.counts.hard),
        };
    }
    const totalRequested = matrix.single_choice.easy +
        matrix.single_choice.medium +
        matrix.single_choice.hard +
        matrix.multiple_choice.easy +
        matrix.multiple_choice.medium +
        matrix.multiple_choice.hard +
        matrix.essay.easy +
        matrix.essay.medium +
        matrix.essay.hard;
    if (totalRequested <= 0) {
        throw new http_error_js_1.HttpError(400, 'Vui lòng chọn ít nhất 1 câu hỏi cần tạo.');
    }
    if (totalRequested > quota_js_1.MAX_QUESTIONS_PER_JOB) {
        throw new http_error_js_1.HttpError(400, `Tổng số câu hỏi mỗi lần tạo tối đa là ${quota_js_1.MAX_QUESTIONS_PER_JOB} câu (hiện chọn ${totalRequested} câu).`);
    }
    const optionCount = Number(raw?.optionCount) === 5 ? 5 : 4;
    const chapter = raw?.chapter?.trim() ? String(raw.chapter).trim().slice(0, 100) : null;
    const tags = Array.isArray(raw?.tags)
        ? raw.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 10)
        : [];
    const pointsRaw = raw?.pointsByDifficulty ?? raw?.points ?? {};
    const clampPoint = (v, def) => {
        const n = Number(v);
        return Number.isFinite(n) && n > 0 && n <= 100 ? Math.round(n * 100) / 100 : def;
    };
    const pointsByDifficulty = {
        easy: clampPoint(pointsRaw.easy, 1),
        medium: clampPoint(pointsRaw.medium, 1.5),
        hard: clampPoint(pointsRaw.hard, 2),
    };
    const language = raw?.language === 'en' ? 'en' : 'vi';
    const extraInstruction = raw?.extraInstruction?.trim()
        ? String(raw.extraInstruction).trim().slice(0, 600)
        : null;
    const verify = Boolean(raw?.verify);
    const docScopes = {};
    if (raw?.docScopes && typeof raw.docScopes === 'object') {
        for (const [k, v] of Object.entries(raw.docScopes)) {
            if (!v || typeof v !== 'object')
                continue;
            const mode = v.mode === 'heading' || v.mode === 'pages' ? v.mode : 'all';
            docScopes[k] = {
                mode,
                headings: Array.isArray(v.headings) ? v.headings.map(String).filter(Boolean) : undefined,
                pageFrom: v.pageFrom ? Number(v.pageFrom) : undefined,
                pageTo: v.pageTo ? Number(v.pageTo) : undefined,
            };
        }
    }
    return {
        matrix,
        optionCount,
        chapter,
        tags,
        pointsByDifficulty,
        language,
        extraInstruction,
        verify,
        docScopes,
        totalRequested,
    };
}
/** Kiểm tra câu trích dẫn nguồn có thực sự xuất hiện (hoặc trùng từ khóa cao) trong chunk hay không. */
function verifyQuoteGroundedInChunks(sourceQuote, chunkTexts) {
    const quote = (sourceQuote ?? '').trim();
    if (!quote || chunkTexts.length === 0)
        return false;
    const normalize = (s) => s
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const normQuote = normalize(quote);
    if (normQuote.length < 8)
        return false;
    const combined = normalize(chunkTexts.join(' '));
    if (combined.includes(normQuote))
        return true;
    // Kiểm tra tỷ lệ từ của quote xuất hiện trong chunk (>= 70%)
    const words = normQuote.split(' ').filter((w) => w.length >= 2);
    if (words.length === 0)
        return false;
    const matched = words.filter((w) => combined.includes(w)).length;
    return matched / words.length >= 0.7;
}
function shuffleOptionsOrder(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
/** Chuẩn hóa và kiểm tra 1 câu hỏi thô do AI sinh ra. */
function validateAndNormalizeAiDraft(rawItem, expectedType, availableChunksMap, fallbackChunks, config) {
    const qType = rawItem?.questionType === 'single_choice' ||
        rawItem?.questionType === 'multiple_choice' ||
        rawItem?.questionType === 'essay'
        ? rawItem.questionType
        : expectedType;
    const difficulty = rawItem?.difficulty === 'easy' || rawItem?.difficulty === 'hard'
        ? rawItem.difficulty
        : 'medium';
    const rawOptions = Array.isArray(rawItem?.options)
        ? shuffleOptionsOrder(rawItem.options)
        : [];
    const normalized = (0, exam_service_js_1.normalizeAndValidateQuestionPayload)({
        questionType: qType,
        content: rawItem?.content ?? '',
        explanation: rawItem?.explanation ?? null,
        points: config.pointsByDifficulty[difficulty] ?? 1,
        difficulty,
        chapter: config.chapter || rawItem?.chapter || null,
        tags: config.tags,
        options: rawOptions,
    });
    // Với câu tự luận, bắt buộc phải có đáp án mẫu / hướng dẫn chấm trong explanation
    if (normalized.questionType === 'essay' && !normalized.explanation) {
        throw new http_error_js_1.HttpError(400, 'Câu hỏi tự luận thiếu đáp án mẫu / hướng dẫn chấm');
    }
    const rawChunkIds = Array.isArray(rawItem?.sourceChunkIds)
        ? rawItem.sourceChunkIds.map(Number).filter((id) => availableChunksMap.has(id))
        : [];
    const matchedChunks = rawChunkIds.length > 0
        ? rawChunkIds.map((id) => availableChunksMap.get(id)).filter(Boolean)
        : fallbackChunks.slice(0, 1);
    const primaryChunk = matchedChunks[0] ?? fallbackChunks[0] ?? null;
    const sourceQuote = String(rawItem?.sourceQuote ?? '').trim().slice(0, 400) || null;
    const qualityFlags = [];
    const isGrounded = verifyQuoteGroundedInChunks(sourceQuote, matchedChunks.map((c) => c.content));
    if (!isGrounded || rawChunkIds.length === 0) {
        qualityFlags.push('ungrounded');
    }
    return {
        questionType: normalized.questionType,
        difficulty: normalized.difficulty,
        content: normalized.content,
        options: normalized.options,
        explanation: normalized.explanation,
        chapter: normalized.chapter || primaryChunk?.heading || null,
        tags: normalized.tags,
        defaultPoints: normalized.points,
        sourceChunkIds: matchedChunks.map((c) => c.chunkId),
        sourceDocId: primaryChunk?.docId ?? null,
        sourceFileName: primaryChunk?.displayFileName ?? null,
        sourcePageFrom: primaryChunk?.pageFrom ?? null,
        sourcePageTo: primaryChunk?.pageTo ?? null,
        sourceQuote,
        qualityFlags,
    };
}
/** Lazy embed các câu hỏi cũ trong ngân hàng chưa có vector để chống trùng chính xác. */
async function ensureClassBankEmbeddings(classId, lecturerId) {
    await (0, schema_js_1.ensureAiRagTables)();
    if (!(0, gemini_client_js_1.isGeminiConfigured)())
        return;
    const missingRows = await (0, database_js_1.query)(`SELECT bq.id, bq.content
       FROM bank_questions bq
       LEFT JOIN bank_question_embeddings bqe ON bqe.bank_question_id = bq.id
      WHERE bq.class_id = $1 AND bqe.bank_question_id IS NULL
      ORDER BY bq.id ASC
      LIMIT 120`, [classId]);
    if (missingRows.length === 0)
        return;
    try {
        const { embeddings, tokensIn } = await (0, gemini_client_js_1.embedBatch)(missingRows.map((r) => r.content), 'SEMANTIC_SIMILARITY');
        for (let i = 0; i < missingRows.length; i++) {
            await (0, vector_store_js_1.upsertBankQuestionEmbedding)(missingRows[i].id, classId, embeddings[i]);
        }
        await (0, quota_js_1.logAiUsage)({
            userId: lecturerId,
            classId,
            feature: 'embed',
            tokensIn,
            tokensOut: 0,
        });
    }
    catch (err) {
        console.warn('[ai-qgen] Không thể lazy-embed ngân hàng câu hỏi cũ:', err?.message);
    }
}
async function ensureLecturerCanManageClassAi(classId, lecturerId) {
    const row = await (0, database_js_1.queryOne)(`SELECT 1
       FROM classes c
       LEFT JOIN class_collaborators cc ON cc.class_id = c.id
      WHERE c.id = $1 AND (c.lecturer_id = $2 OR cc.lecturer_id = $2)
      LIMIT 1`, [classId, lecturerId]);
    if (!row) {
        throw new http_error_js_1.HttpError(403, 'Bạn không có quyền quản lý ngân hàng câu hỏi của lớp này');
    }
}
/** Khởi tạo job sinh câu hỏi bằng AI và chạy bất đồng bộ ở nền. */
async function createQuestionGenerationJob(classId, lecturerId, rawBody) {
    await (0, schema_js_1.ensureAiRagTables)();
    await ensureLecturerCanManageClassAi(classId, lecturerId);
    await (0, quota_js_1.assertQuestionGenQuota)(lecturerId, classId);
    if (!(0, gemini_client_js_1.isGeminiConfigured)()) {
        throw new http_error_js_1.HttpError(503, 'Chưa cấu hình GEMINI_API_KEY trong backend/.env. Vui lòng thêm khóa API Gemini trước khi tạo câu hỏi bằng AI.');
    }
    const docIds = Array.isArray(rawBody?.docIds)
        ? Array.from(new Set(rawBody.docIds.map(Number).filter((n) => Number.isInteger(n) && n > 0)))
        : [];
    if (docIds.length === 0) {
        throw new http_error_js_1.HttpError(400, 'Vui lòng chọn ít nhất 1 tài liệu nguồn đã sẵn sàng.');
    }
    const readyDocs = await (0, database_js_1.query)(`SELECT caf.doc_id
       FROM class_attach_files caf
       JOIN doc_ingestions di ON di.doc_id = caf.doc_id
      WHERE caf.class_id = $1
        AND caf.doc_id = ANY($2::int[])
        AND di.status = 'ready'`, [classId, docIds]);
    if (readyDocs.length === 0) {
        throw new http_error_js_1.HttpError(400, 'Các tài liệu đã chọn chưa hoàn tất lập chỉ mục. Vui lòng đợi trạng thái chuyển sang "Sẵn sàng".');
    }
    const validDocIds = readyDocs.map((r) => Number(r.doc_id));
    const config = normalizeJobConfig(rawBody?.config ?? rawBody);
    const created = await (0, database_js_1.queryOne)(`INSERT INTO ai_generation_jobs (class_id, lecturer_id, doc_ids, config, status, progress)
     VALUES ($1, $2, $3, $4::jsonb, 'queued', 0)
     RETURNING id`, [classId, lecturerId, validDocIds, JSON.stringify(config)]);
    const jobId = Number(created.id);
    // Chạy bất đồng bộ trong tiến trình
    setImmediate(() => {
        void executeQuestionGenerationJob(jobId).catch((err) => {
            console.error(`[ai-qgen] Lỗi khi chạy job #${jobId}:`, err);
        });
    });
    return getQuestionJobDetails(jobId, lecturerId);
}
async function loadFilteredChunksForJob(docIds, docScopes) {
    const rows = await (0, database_js_1.query)(`SELECT dc.id AS chunk_id,
            dc.doc_id,
            d.file_name,
            dc.chunk_index,
            dc.heading,
            dc.page_from,
            dc.page_to,
            dc.content
       FROM doc_chunks dc
       JOIN docs d ON d.id = dc.doc_id
      WHERE dc.doc_id = ANY($1::int[])
      ORDER BY dc.doc_id ASC, dc.chunk_index ASC`, [docIds]);
    const all = rows.map((r) => ({
        chunkId: Number(r.chunk_id),
        docId: Number(r.doc_id),
        fileName: String(r.file_name),
        displayFileName: (0, chunker_js_1.cleanDisplayFileName)(String(r.file_name)),
        chunkIndex: Number(r.chunk_index),
        heading: r.heading ?? null,
        pageFrom: r.page_from !== null ? Number(r.page_from) : null,
        pageTo: r.page_to !== null ? Number(r.page_to) : null,
        content: String(r.content),
    }));
    const filtered = all.filter((c) => {
        const scope = docScopes[String(c.docId)];
        if (!scope || scope.mode === 'all')
            return true;
        if (scope.mode === 'heading' && Array.isArray(scope.headings) && scope.headings.length > 0) {
            return c.heading !== null && scope.headings.includes(c.heading);
        }
        if (scope.mode === 'pages') {
            const from = scope.pageFrom ?? 1;
            const to = scope.pageTo ?? 9999;
            const pFrom = c.pageFrom ?? 1;
            const pTo = c.pageTo ?? pFrom;
            return pTo >= from && pFrom <= to;
        }
        return true;
    });
    return filtered.length > 0 ? filtered : all;
}
/** Chia đều danh sách chunk thành các nhóm trải rộng khắp tài liệu để không dồn câu hỏi vào đầu file. */
function buildDistributedChunkGroups(chunks, groupCount, chunksPerGroup = 6) {
    if (chunks.length === 0)
        return [];
    const groups = [];
    const total = chunks.length;
    for (let g = 0; g < groupCount; g++) {
        if (total <= chunksPerGroup) {
            groups.push(chunks);
            continue;
        }
        const startRatio = groupCount > 1 ? g / groupCount : 0;
        const startIdx = Math.floor(startRatio * Math.max(1, total - chunksPerGroup));
        const slice = chunks.slice(startIdx, startIdx + chunksPerGroup);
        groups.push(slice);
    }
    return groups;
}
function splitConfigIntoBatches(config, maxPerBatch = 8) {
    const batches = [];
    for (const qt of ['single_choice', 'multiple_choice', 'essay']) {
        let remEasy = config.matrix[qt].easy;
        let remMed = config.matrix[qt].medium;
        let remHard = config.matrix[qt].hard;
        while (remEasy + remMed + remHard > 0) {
            let takeEasy = Math.min(remEasy, maxPerBatch);
            let left = maxPerBatch - takeEasy;
            let takeMed = Math.min(remMed, left);
            left -= takeMed;
            let takeHard = Math.min(remHard, left);
            batches.push({
                questionType: qt,
                counts: { easy: takeEasy, medium: takeMed, hard: takeHard },
            });
            remEasy -= takeEasy;
            remMed -= takeMed;
            remHard -= takeHard;
        }
    }
    return batches;
}
async function executeQuestionGenerationJob(jobId) {
    const job = await (0, database_js_1.queryOne)('SELECT * FROM ai_generation_jobs WHERE id = $1', [jobId]);
    if (!job || job.status === 'cancelled')
        return;
    const classId = Number(job.class_id);
    const lecturerId = Number(job.lecturer_id);
    const docIds = Array.isArray(job.doc_ids) ? job.doc_ids.map(Number) : [];
    const config = normalizeJobConfig(job.config);
    await (0, database_js_1.query)(`UPDATE ai_generation_jobs SET status = 'running', progress = 5 WHERE id = $1`, [jobId]);
    let totalTokensIn = 0;
    let totalTokensOut = 0;
    try {
        await ensureClassBankEmbeddings(classId, lecturerId);
        const chunks = await loadFilteredChunksForJob(docIds, config.docScopes);
        if (chunks.length === 0) {
            throw new Error('Không tìm thấy đoạn văn bản nào trong phạm vi tài liệu đã chọn.');
        }
        const chunksMap = new Map(chunks.map((c) => [c.chunkId, c]));
        const existingBankRows = await (0, database_js_1.query)(`SELECT content FROM bank_questions WHERE class_id = $1 ORDER BY id DESC LIMIT 20`, [classId]);
        const avoidContents = existingBankRows.map((r) => r.content);
        const batches = splitConfigIntoBatches(config, 8);
        const chunkGroups = buildDistributedChunkGroups(chunks, Math.max(1, batches.length), 7);
        const savedEmbeddingsInJob = [];
        const systemPrompt = (0, prompts_js_1.buildQuestionGenerationSystemPrompt)(config.language);
        const schema = (0, prompts_js_1.getQuestionGenerationSchema)();
        for (let bIdx = 0; bIdx < batches.length; bIdx++) {
            if (cancelledJobIds.has(jobId)) {
                cancelledJobIds.delete(jobId);
                await (0, database_js_1.query)(`UPDATE ai_generation_jobs SET status = 'cancelled', finished_at = NOW() WHERE id = $1`, [jobId]);
                return;
            }
            const batch = batches[bIdx];
            const groupChunks = chunkGroups[bIdx % chunkGroups.length] || chunks.slice(0, 6);
            const userPrompt = (0, prompts_js_1.buildQuestionGenerationUserPrompt)({
                questionType: batch.questionType,
                counts: batch.counts,
                optionCount: config.optionCount,
                chapter: config.chapter,
                language: config.language,
                extraInstruction: config.extraInstruction,
                chunks: groupChunks,
                avoidContents,
            });
            const genRes = await (0, gemini_client_js_1.generateStructuredJson)({
                systemInstruction: systemPrompt,
                prompt: userPrompt,
                responseSchema: schema,
                temperature: 0.4,
                thinkingBudget: 1024,
                timeoutMs: 90_000,
            });
            totalTokensIn += genRes.tokensIn;
            totalTokensOut += genRes.tokensOut;
            const rawQuestions = Array.isArray(genRes.data?.questions) ? genRes.data.questions : [];
            const validDrafts = [];
            for (const rawQ of rawQuestions) {
                try {
                    const normalizedDraft = validateAndNormalizeAiDraft(rawQ, batch.questionType, chunksMap, groupChunks, config);
                    validDrafts.push(normalizedDraft);
                    avoidContents.unshift(normalizedDraft.content);
                }
                catch {
                    // Bỏ qua câu không đạt chuẩn schema
                }
            }
            if (validDrafts.length > 0) {
                // Kiểm tra chéo đáp án (nếu GV bật verify và là câu trắc nghiệm)
                const verifyNotes = new Map();
                if (config.verify && batch.questionType !== 'essay') {
                    try {
                        const verifyItems = validDrafts.map((d, idx) => {
                            const ctxText = d.sourceChunkIds
                                .map((cid) => chunksMap.get(cid)?.content || '')
                                .join('\n');
                            return {
                                index: idx,
                                questionType: d.questionType,
                                content: d.content,
                                options: d.options,
                                contextText: ctxText || groupChunks.map((c) => c.content).join('\n'),
                            };
                        });
                        const verRes = await (0, gemini_client_js_1.generateStructuredJson)({
                            prompt: (0, prompts_js_1.buildQuestionVerificationPrompt)(verifyItems),
                            responseSchema: prompts_js_1.QUESTION_VERIFICATION_SCHEMA,
                            temperature: 0.1,
                            thinkingBudget: 512,
                            timeoutMs: 45_000,
                        });
                        totalTokensIn += verRes.tokensIn;
                        totalTokensOut += verRes.tokensOut;
                        for (const r of verRes.data?.results ?? []) {
                            const draft = validDrafts[r.index];
                            if (!draft)
                                continue;
                            const expectedCorrect = draft.options
                                .map((o, i) => (o.isCorrect ? i : -1))
                                .filter((i) => i >= 0);
                            const verCorrect = (r.correctOptionIndices ?? []).sort((a, b) => a - b);
                            const sameAnswer = expectedCorrect.length === verCorrect.length &&
                                expectedCorrect.every((val, idx) => val === verCorrect[idx]);
                            if (!sameAnswer || !r.isGrounded) {
                                const verLetters = verCorrect
                                    .map((i) => String.fromCharCode(65 + i))
                                    .join(', ');
                                verifyNotes.set(r.index, {
                                    failed: true,
                                    note: !sameAnswer
                                        ? `Kiểm tra chéo gợi ý đáp án ${verLetters || 'khác'} (${r.note || 'cần xem lại'})`
                                        : r.note || 'Ngữ cảnh chưa đủ rõ',
                                });
                            }
                        }
                    }
                    catch {
                        // Không chặn luồng chính nếu bước kiểm tra chéo phụ gặp lỗi
                    }
                }
                // Tạo embedding cho các câu hỏi vừa sinh để chống trùng bằng pgvector
                let draftEmbeddings = [];
                try {
                    const embRes = await (0, gemini_client_js_1.embedBatch)(validDrafts.map((d) => d.content), 'SEMANTIC_SIMILARITY');
                    draftEmbeddings = embRes.embeddings;
                    totalTokensIn += embRes.tokensIn;
                }
                catch {
                    // Tiếp tục nếu lỗi tạm thời
                }
                for (let i = 0; i < validDrafts.length; i++) {
                    const d = validDrafts[i];
                    const emb = draftEmbeddings[i] ?? null;
                    const flags = new Set(d.qualityFlags);
                    let duplicateOf = null;
                    let duplicateContent = null;
                    let verifyNote = null;
                    const verInfo = verifyNotes.get(i);
                    if (verInfo?.failed) {
                        flags.add('verify_failed');
                        verifyNote = verInfo.note;
                    }
                    if (emb) {
                        // 1. So với ngân hàng câu hỏi của lớp qua pgvector
                        const bankDup = await (0, vector_store_js_1.findDuplicateInClassBank)(classId, emb, 0.88);
                        if (bankDup) {
                            flags.add('duplicate_bank');
                            duplicateOf = bankDup.bankQuestionId;
                            duplicateContent = bankDup.content;
                        }
                        // 2. So với các câu vừa sinh trước đó trong cùng job
                        for (const prev of savedEmbeddingsInJob) {
                            if ((0, schema_js_1.cosineSim)(emb, prev.embedding) >= 0.88) {
                                flags.add('duplicate_batch');
                                if (!duplicateContent)
                                    duplicateContent = prev.content;
                                break;
                            }
                        }
                    }
                    const vecLiteral = emb ? (0, schema_js_1.toPgVectorLiteral)(emb) : null;
                    const inserted = await (0, database_js_1.queryOne)(`INSERT INTO ai_question_drafts (
               job_id, class_id, question_type, difficulty, content, options,
               explanation, chapter, tags, default_points, source_chunk_ids,
               source_doc_id, source_file_name, source_page_from, source_page_to,
               source_quote, content_embedding, quality_flags,
               duplicate_of, duplicate_content, verify_note, status
             )
             VALUES (
               $1, $2, $3, $4, $5, $6::jsonb,
               $7, $8, $9, $10, $11,
               $12, $13, $14, $15,
               $16, $17::vector(768), $18,
               $19, $20, $21, 'draft'
             )
             RETURNING id`, [
                        jobId,
                        classId,
                        d.questionType,
                        d.difficulty,
                        d.content,
                        JSON.stringify(d.options),
                        d.explanation,
                        d.chapter,
                        d.tags,
                        d.defaultPoints,
                        d.sourceChunkIds,
                        d.sourceDocId,
                        d.sourceFileName,
                        d.sourcePageFrom,
                        d.sourcePageTo,
                        d.sourceQuote,
                        vecLiteral,
                        Array.from(flags),
                        duplicateOf,
                        duplicateContent,
                        verifyNote,
                    ]);
                    if (emb && inserted) {
                        savedEmbeddingsInJob.push({
                            draftId: Number(inserted.id),
                            content: d.content,
                            embedding: emb,
                        });
                    }
                }
            }
            const progress = Math.min(95, Math.round(((bIdx + 1) / batches.length) * 90) + 5);
            await (0, database_js_1.query)(`UPDATE ai_generation_jobs
            SET progress = $2,
                tokens_in = $3,
                tokens_out = $4
          WHERE id = $1`, [jobId, progress, totalTokensIn, totalTokensOut]);
        }
        await (0, database_js_1.query)(`UPDATE ai_generation_jobs
          SET status = 'done',
              progress = 100,
              tokens_in = $2,
              tokens_out = $3,
              finished_at = NOW()
        WHERE id = $1`, [jobId, totalTokensIn, totalTokensOut]);
        await (0, quota_js_1.logAiUsage)({
            userId: lecturerId,
            classId,
            feature: 'generate',
            tokensIn: totalTokensIn,
            tokensOut: totalTokensOut,
        });
    }
    catch (err) {
        const msg = err instanceof gemini_client_js_1.GeminiApiError
            ? err.message
            : err?.message || 'Lỗi không xác định khi tạo câu hỏi bằng AI';
        await (0, database_js_1.query)(`UPDATE ai_generation_jobs
          SET status = 'failed',
              error_message = $2,
              tokens_in = $3,
              tokens_out = $4,
              finished_at = NOW()
        WHERE id = $1`, [jobId, msg, totalTokensIn, totalTokensOut]);
    }
}
function formatDraftRow(r) {
    return {
        id: Number(r.id),
        jobId: Number(r.job_id),
        classId: Number(r.class_id),
        questionType: r.question_type,
        difficulty: r.difficulty,
        content: String(r.content),
        options: Array.isArray(r.options)
            ? r.options.map((o) => ({
                content: String(o.content ?? ''),
                isCorrect: Boolean(o.isCorrect ?? o.is_correct),
            }))
            : [],
        explanation: r.explanation ?? null,
        chapter: r.chapter ?? null,
        tags: Array.isArray(r.tags) ? r.tags : [],
        defaultPoints: Number(r.default_points ?? 1),
        sourceChunkIds: Array.isArray(r.source_chunk_ids) ? r.source_chunk_ids.map(Number) : [],
        sourceDocId: r.source_doc_id !== null ? Number(r.source_doc_id) : null,
        sourceFileName: r.source_file_name ?? null,
        sourcePageFrom: r.source_page_from !== null ? Number(r.source_page_from) : null,
        sourcePageTo: r.source_page_to !== null ? Number(r.source_page_to) : null,
        sourceQuote: r.source_quote ?? null,
        qualityFlags: Array.isArray(r.quality_flags) ? r.quality_flags : [],
        duplicateOf: r.duplicate_of !== null ? Number(r.duplicate_of) : null,
        duplicateContent: r.duplicate_content ?? null,
        verifyNote: r.verify_note ?? null,
        status: r.status,
        bankQuestionId: r.bank_question_id !== null ? Number(r.bank_question_id) : null,
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
    };
}
async function getQuestionJobDetails(jobId, lecturerId) {
    await (0, schema_js_1.ensureAiRagTables)();
    const job = await (0, database_js_1.queryOne)('SELECT * FROM ai_generation_jobs WHERE id = $1', [jobId]);
    if (!job)
        throw new http_error_js_1.HttpError(404, 'Không tìm thấy phiên tạo câu hỏi AI');
    await ensureLecturerCanManageClassAi(Number(job.class_id), lecturerId);
    const drafts = await (0, database_js_1.query)(`SELECT * FROM ai_question_drafts WHERE job_id = $1 ORDER BY id ASC`, [jobId]);
    return {
        id: Number(job.id),
        classId: Number(job.class_id),
        lecturerId: Number(job.lecturer_id),
        docIds: Array.isArray(job.doc_ids) ? job.doc_ids.map(Number) : [],
        config: job.config,
        status: job.status,
        progress: Number(job.progress ?? 0),
        errorMessage: job.error_message ?? null,
        tokensIn: Number(job.tokens_in ?? 0),
        tokensOut: Number(job.tokens_out ?? 0),
        createdAt: new Date(job.created_at).toISOString(),
        finishedAt: job.finished_at ? new Date(job.finished_at).toISOString() : null,
        drafts: drafts.map(formatDraftRow),
    };
}
async function listClassQuestionJobs(classId, lecturerId) {
    await (0, schema_js_1.ensureAiRagTables)();
    await ensureLecturerCanManageClassAi(classId, lecturerId);
    const rows = await (0, database_js_1.query)(`SELECT j.*,
            COUNT(d.id)::int AS total_drafts,
            COUNT(d.id) FILTER (WHERE d.status = 'draft')::int AS pending_drafts,
            COUNT(d.id) FILTER (WHERE d.status = 'accepted')::int AS accepted_drafts
       FROM ai_generation_jobs j
       LEFT JOIN ai_question_drafts d ON d.job_id = j.id
      WHERE j.class_id = $1
      GROUP BY j.id
      ORDER BY j.created_at DESC
      LIMIT 20`, [classId]);
    return rows.map((r) => ({
        id: Number(r.id),
        classId: Number(r.class_id),
        status: r.status,
        progress: Number(r.progress ?? 0),
        errorMessage: r.error_message ?? null,
        config: r.config,
        totalDrafts: Number(r.total_drafts ?? 0),
        pendingDrafts: Number(r.pending_drafts ?? 0),
        acceptedDrafts: Number(r.accepted_drafts ?? 0),
        createdAt: new Date(r.created_at).toISOString(),
        finishedAt: r.finished_at ? new Date(r.finished_at).toISOString() : null,
    }));
}
async function cancelQuestionJob(jobId, lecturerId) {
    await (0, schema_js_1.ensureAiRagTables)();
    const job = await (0, database_js_1.queryOne)('SELECT * FROM ai_generation_jobs WHERE id = $1', [jobId]);
    if (!job)
        throw new http_error_js_1.HttpError(404, 'Không tìm thấy tiến trình');
    await ensureLecturerCanManageClassAi(Number(job.class_id), lecturerId);
    cancelledJobIds.add(jobId);
    await (0, database_js_1.query)(`UPDATE ai_generation_jobs
        SET status = 'cancelled',
            finished_at = COALESCE(finished_at, NOW())
      WHERE id = $1 AND status IN ('queued', 'running')`, [jobId]);
    return getQuestionJobDetails(jobId, lecturerId);
}
async function ensureDraftAccess(draftId, lecturerId) {
    await (0, schema_js_1.ensureAiRagTables)();
    const draft = await (0, database_js_1.queryOne)('SELECT * FROM ai_question_drafts WHERE id = $1', [draftId]);
    if (!draft)
        throw new http_error_js_1.HttpError(404, 'Không tìm thấy bản nháp câu hỏi');
    await ensureLecturerCanManageClassAi(Number(draft.class_id), lecturerId);
    return draft;
}
async function updateQuestionDraft(draftId, lecturerId, input) {
    const existing = await ensureDraftAccess(draftId, lecturerId);
    const normalized = (0, exam_service_js_1.normalizeAndValidateQuestionPayload)({
        questionType: input.questionType ?? existing.question_type,
        content: input.content ?? existing.content,
        explanation: input.explanation !== undefined ? input.explanation : existing.explanation,
        points: input.defaultPoints ?? Number(existing.default_points ?? 1),
        difficulty: input.difficulty ?? existing.difficulty,
        chapter: input.chapter !== undefined ? input.chapter : existing.chapter,
        tags: input.tags ?? existing.tags,
        options: input.options ?? existing.options,
    });
    // Sau khi giảng viên chủ động sửa tay, gỡ cờ verify_failed
    const updatedFlags = (existing.quality_flags || []).filter((f) => f !== 'verify_failed');
    const row = await (0, database_js_1.queryOne)(`UPDATE ai_question_drafts
        SET question_type = $2,
            difficulty = $3,
            content = $4,
            options = $5::jsonb,
            explanation = $6,
            chapter = $7,
            tags = $8,
            default_points = $9,
            quality_flags = $10,
            updated_at = NOW()
      WHERE id = $1
      RETURNING *`, [
        draftId,
        normalized.questionType,
        normalized.difficulty,
        normalized.content,
        JSON.stringify(normalized.options),
        normalized.explanation,
        normalized.chapter,
        normalized.tags,
        normalized.points,
        updatedFlags,
    ]);
    return formatDraftRow(row);
}
/** Sinh lại 1 bản nháp câu hỏi với cùng loại, độ khó và ngữ cảnh tài liệu. */
async function regenerateSingleDraft(draftId, lecturerId) {
    const draft = await ensureDraftAccess(draftId, lecturerId);
    const job = await (0, database_js_1.queryOne)('SELECT * FROM ai_generation_jobs WHERE id = $1', [
        draft.job_id,
    ]);
    if (!job)
        throw new http_error_js_1.HttpError(404, 'Không tìm thấy job gốc');
    const config = normalizeJobConfig(job.config);
    const chunkIds = Array.isArray(draft.source_chunk_ids)
        ? draft.source_chunk_ids.map(Number)
        : [];
    let chunks = await loadFilteredChunksForJob(Array.isArray(job.doc_ids) ? job.doc_ids.map(Number) : [], config.docScopes);
    const chunksMap = new Map(chunks.map((c) => [c.chunkId, c]));
    let targetChunks = chunkIds.map((id) => chunksMap.get(id)).filter(Boolean);
    if (targetChunks.length === 0) {
        targetChunks = chunks.slice(0, 5);
    }
    const qType = draft.question_type;
    const diff = draft.difficulty;
    const counts = {
        easy: diff === 'easy' ? 1 : 0,
        medium: diff === 'medium' ? 1 : 0,
        hard: diff === 'hard' ? 1 : 0,
    };
    const userPrompt = (0, prompts_js_1.buildQuestionGenerationUserPrompt)({
        questionType: qType,
        counts,
        optionCount: config.optionCount,
        chapter: draft.chapter || config.chapter,
        language: config.language,
        extraInstruction: config.extraInstruction,
        chunks: targetChunks,
        avoidContents: [draft.content],
    });
    const genRes = await (0, gemini_client_js_1.generateStructuredJson)({
        systemInstruction: (0, prompts_js_1.buildQuestionGenerationSystemPrompt)(config.language),
        prompt: userPrompt,
        responseSchema: (0, prompts_js_1.getQuestionGenerationSchema)(),
        temperature: 0.55,
        thinkingBudget: 512,
        timeoutMs: 45_000,
    });
    await (0, quota_js_1.logAiUsage)({
        userId: lecturerId,
        classId: Number(draft.class_id),
        feature: 'generate',
        tokensIn: genRes.tokensIn,
        tokensOut: genRes.tokensOut,
    });
    const rawQ = genRes.data?.questions?.[0];
    if (!rawQ) {
        throw new http_error_js_1.HttpError(502, 'AI không trả về câu hỏi thay thế hợp lệ. Vui lòng thử lại.');
    }
    const normalizedDraft = validateAndNormalizeAiDraft(rawQ, qType, chunksMap, targetChunks, config);
    const updated = await (0, database_js_1.queryOne)(`UPDATE ai_question_drafts
        SET content = $2,
            options = $3::jsonb,
            explanation = $4,
            chapter = $5,
            source_chunk_ids = $6,
            source_doc_id = $7,
            source_file_name = $8,
            source_page_from = $9,
            source_page_to = $10,
            source_quote = $11,
            quality_flags = $12,
            duplicate_of = NULL,
            duplicate_content = NULL,
            verify_note = NULL,
            status = 'draft',
            updated_at = NOW()
      WHERE id = $1
      RETURNING *`, [
        draftId,
        normalizedDraft.content,
        JSON.stringify(normalizedDraft.options),
        normalizedDraft.explanation,
        normalizedDraft.chapter,
        normalizedDraft.sourceChunkIds,
        normalizedDraft.sourceDocId,
        normalizedDraft.sourceFileName,
        normalizedDraft.sourcePageFrom,
        normalizedDraft.sourcePageTo,
        normalizedDraft.sourceQuote,
        normalizedDraft.qualityFlags,
    ]);
    return formatDraftRow(updated);
}
/** Chấp nhận danh sách bản nháp và thêm chính thức vào bank_questions của lớp. */
async function acceptQuestionDrafts(lecturerId, draftIds) {
    await (0, schema_js_1.ensureAiRagTables)();
    if (!Array.isArray(draftIds) || draftIds.length === 0) {
        throw new http_error_js_1.HttpError(400, 'Vui lòng chọn ít nhất 1 bản nháp câu hỏi để thêm vào ngân hàng.');
    }
    const cleanIds = Array.from(new Set(draftIds.map(Number).filter((n) => Number.isInteger(n) && n > 0)));
    const drafts = await (0, database_js_1.query)(`SELECT * FROM ai_question_drafts WHERE id = ANY($1::int[]) ORDER BY id ASC`, [cleanIds]);
    if (drafts.length === 0) {
        throw new http_error_js_1.HttpError(404, 'Không tìm thấy bản nháp câu hỏi đã chọn.');
    }
    const classIds = Array.from(new Set(drafts.map((d) => Number(d.class_id))));
    for (const cid of classIds) {
        await ensureLecturerCanManageClassAi(cid, lecturerId);
    }
    const createdBankIds = await (0, database_js_1.withTransaction)(async (client) => {
        const ids = [];
        for (const d of drafts) {
            if (d.status === 'accepted' && d.bank_question_id) {
                ids.push(Number(d.bank_question_id));
                continue;
            }
            const rawOptions = Array.isArray(d.options) ? d.options : [];
            const normalized = (0, exam_service_js_1.normalizeAndValidateQuestionPayload)({
                questionType: d.question_type,
                content: d.content,
                explanation: d.explanation,
                points: Number(d.default_points ?? 1),
                difficulty: d.difficulty,
                chapter: d.chapter,
                tags: Array.isArray(d.tags) ? d.tags : [],
                options: rawOptions,
            });
            const sourceDocIds = d.source_doc_id ? [Number(d.source_doc_id)] : [];
            const qRes = await client.query(`INSERT INTO bank_questions
           (class_id, created_by, question_type, content, explanation, default_points,
            difficulty, chapter, tags, source, ai_draft_id, source_doc_ids)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'ai', $10, $11)
         RETURNING id`, [
                Number(d.class_id),
                lecturerId,
                normalized.questionType,
                normalized.content,
                normalized.explanation,
                normalized.points,
                normalized.difficulty,
                normalized.chapter,
                normalized.tags,
                Number(d.id),
                sourceDocIds,
            ]);
            const bankQuestionId = Number(qRes.rows[0].id);
            if (normalized.options.length > 0) {
                const values = [];
                const placeholders = normalized.options.map((opt, idx) => {
                    values.push(bankQuestionId, opt.content, opt.isCorrect, idx);
                    const base = idx * 4;
                    return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4})`;
                });
                await client.query(`INSERT INTO bank_question_options (question_id, content, is_correct, position)
           VALUES ${placeholders.join(',')}`, values);
            }
            const parsedVec = (0, schema_js_1.parsePgVectorLiteral)(d.content_embedding);
            if (parsedVec && parsedVec.length === 768) {
                await client.query(`INSERT INTO bank_question_embeddings (bank_question_id, class_id, embedding)
           VALUES ($1, $2, $3::vector(768))
           ON CONFLICT (bank_question_id) DO UPDATE SET embedding = EXCLUDED.embedding`, [bankQuestionId, Number(d.class_id), (0, schema_js_1.toPgVectorLiteral)(parsedVec)]);
            }
            await client.query(`UPDATE ai_question_drafts
            SET status = 'accepted',
                bank_question_id = $2,
                updated_at = NOW()
          WHERE id = $1`, [Number(d.id), bankQuestionId]);
            ids.push(bankQuestionId);
        }
        return ids;
    });
    return {
        acceptedCount: createdBankIds.length,
        bankQuestionIds: createdBankIds,
    };
}
async function discardQuestionDrafts(lecturerId, draftIds) {
    await (0, schema_js_1.ensureAiRagTables)();
    if (!Array.isArray(draftIds) || draftIds.length === 0) {
        throw new http_error_js_1.HttpError(400, 'Vui lòng chọn ít nhất 1 bản nháp để loại bỏ.');
    }
    const cleanIds = Array.from(new Set(draftIds.map(Number).filter((n) => Number.isInteger(n) && n > 0)));
    const drafts = await (0, database_js_1.query)(`SELECT id, class_id FROM ai_question_drafts WHERE id = ANY($1::int[])`, [cleanIds]);
    const classIds = Array.from(new Set(drafts.map((d) => Number(d.class_id))));
    for (const cid of classIds) {
        await ensureLecturerCanManageClassAi(cid, lecturerId);
    }
    await (0, database_js_1.query)(`UPDATE ai_question_drafts
        SET status = 'discarded',
            updated_at = NOW()
      WHERE id = ANY($1::int[]) AND status = 'draft'`, [cleanIds]);
    return { discardedCount: cleanIds.length };
}
//# sourceMappingURL=question-gen.service.js.map