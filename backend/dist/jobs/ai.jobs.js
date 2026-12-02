"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startAiJobs = startAiJobs;
// src/jobs/ai.jobs.ts
const ingestion_service_js_1 = require("../services/ai/ingestion.service.js");
function startAiJobs() {
    setTimeout(() => {
        void (0, ingestion_service_js_1.resumePendingIngestionsOnStartup)().catch((err) => {
            console.warn('[ai-jobs] Không thể khôi phục hàng đợi index tài liệu:', err?.message);
        });
    }, 1500);
}
//# sourceMappingURL=ai.jobs.js.map