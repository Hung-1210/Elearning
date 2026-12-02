"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const https_1 = __importDefault(require("https"));
const os_1 = __importDefault(require("os"));
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const database_js_1 = require("./config/database.js");
const security_middleware_js_1 = require("./middleware/security.middleware.js");
const auth_middleware_js_1 = require("./middleware/auth.middleware.js");
const http_error_js_1 = require("./utils/http-error.js");
const auth_routes_js_1 = __importDefault(require("./routes/auth.routes.js"));
const class_routes_js_1 = __importDefault(require("./routes/class.routes.js"));
const exercise_routes_js_1 = __importDefault(require("./routes/exercise.routes.js"));
const document_routes_js_1 = __importDefault(require("./routes/document.routes.js"));
const meeting_routes_js_1 = __importDefault(require("./routes/meeting.routes.js"));
const file_routes_js_1 = __importDefault(require("./routes/file.routes.js"));
const meeting_service_js_1 = require("./services/meeting.service.js");
const class_service_js_1 = require("./services/class.service.js");
const auth_service_js_1 = require("./services/auth.service.js");
const exam_routes_js_1 = __importDefault(require("./routes/exam.routes.js"));
const face_attendance_routes_js_1 = __importDefault(require("./routes/face-attendance.routes.js"));
const ai_routes_js_1 = __importDefault(require("./routes/ai.routes.js"));
const monitor_socket_js_1 = require("./sockets/monitor.socket.js");
const attendance_socket_js_1 = require("./sockets/attendance.socket.js");
const face_profile_service_js_1 = require("./services/face-profile.service.js");
const schema_js_1 = require("./services/ai/schema.js");
const grading_service_js_1 = require("./services/exam/grading.service.js");
const proctoring_jobs_js_1 = require("./jobs/proctoring.jobs.js");
const ai_jobs_js_1 = require("./jobs/ai.jobs.js");
const app = (0, express_1.default)();
const isProd = process.env.NODE_ENV === 'production';
const PORT = parseInt(process.env.PORT || '3001', 10);
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
function getAllowedOrigins() {
    const fromEnv = (process.env.CORS_ORIGINS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    const origins = new Set([FRONTEND_URL, ...fromEnv]);
    if (!isProd) {
        origins.add('https://localhost:5173');
        origins.add('http://localhost:5173');
    }
    return Array.from(origins);
}
const allowedOrigins = getAllowedOrigins();
if (isProd || process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
}
// ── Middleware ───────────────────────────────────────────────
app.use(security_middleware_js_1.securityHeaders);
app.use((0, cors_1.default)({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express_1.default.json({ limit: '2mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '2mb' }));
app.use((0, cookie_parser_1.default)());
// Ensure upload directories exist (neither is publicly served via express.static)
const UPLOADS_DIR = path_1.default.join(process.cwd(), 'uploads');
if (!fs_1.default.existsSync(UPLOADS_DIR))
    fs_1.default.mkdirSync(UPLOADS_DIR, { recursive: true });
const PRIVATE_UPLOADS_DIR = path_1.default.join(process.cwd(), 'private-uploads');
if (!fs_1.default.existsSync(PRIVATE_UPLOADS_DIR))
    fs_1.default.mkdirSync(PRIVATE_UPLOADS_DIR, { recursive: true });
// ── API Routes ───────────────────────────────────────────────
app.use('/api/auth', auth_routes_js_1.default);
app.use('/api/classes', class_routes_js_1.default);
app.use('/api/exercises', exercise_routes_js_1.default);
app.use('/api/documents', document_routes_js_1.default);
app.use('/api/meetings', meeting_routes_js_1.default);
app.use('/api/files', file_routes_js_1.default);
app.use('/api', face_attendance_routes_js_1.default);
app.use('/api', ai_routes_js_1.default);
app.use('/api', exam_routes_js_1.default);
// Health check
app.get('/api/health', async (_req, res) => {
    try {
        await database_js_1.pool.query('SELECT 1');
        res.json({ status: 'ok', db: 'ok', timestamp: new Date().toISOString() });
    }
    catch {
        res.status(503).json({ status: 'degraded', db: 'error', timestamp: new Date().toISOString() });
    }
});
// 404 JSON fallback for unknown API routes
app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, error: 'Không tìm thấy endpoint' });
});
// Global error handler (handles multer limits/filters & avoids leaking internals in prod)
app.use((err, _req, res, _next) => {
    if (err instanceof multer_1.default.MulterError) {
        const msg = err.code === 'LIMIT_FILE_SIZE'
            ? 'Dung lượng tệp vượt quá giới hạn cho phép (tối đa 25MB).'
            : err.code === 'LIMIT_FILE_COUNT'
                ? 'Số lượng tệp vượt quá giới hạn cho phép.'
                : 'Lỗi tải tệp lên.';
        res.status(400).json({ success: false, error: msg });
        return;
    }
    if (err instanceof http_error_js_1.HttpError) {
        res.status(err.status).json({ success: false, error: err.message });
        return;
    }
    if (err instanceof Error && err.message.includes('không được phép tải lên')) {
        res.status(400).json({ success: false, error: err.message });
        return;
    }
    console.error('[server error]', err);
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
});
// ── HTTP/HTTPS Server ────────────────────────────────────────
let server;
const sslKeyPath = !isProd ? process.env.SSL_KEY_PATH : undefined;
const sslCertPath = !isProd ? process.env.SSL_CERT_PATH : undefined;
if (sslKeyPath && sslCertPath && fs_1.default.existsSync(sslKeyPath) && fs_1.default.existsSync(sslCertPath)) {
    const sslCredentials = {
        key: fs_1.default.readFileSync(sslKeyPath, 'utf8'),
        cert: fs_1.default.readFileSync(sslCertPath, 'utf8'),
    };
    server = https_1.default.createServer(sslCredentials, app);
    console.log('🔒 Running with HTTPS (dev)');
}
else {
    server = (0, http_1.createServer)(app);
    if (!isProd) {
        console.log('⚠️  Running with HTTP (no SSL certs found)');
    }
}
// ── Socket.IO (WebRTC signaling + Proctoring monitor) ─────────
const io = new socket_io_1.Server(server, {
    cors: {
        origin: allowedOrigins,
        credentials: true,
    },
});
// Register proctoring monitor namespace & meeting attendance io
(0, monitor_socket_js_1.registerMonitorNamespace)(io);
(0, attendance_socket_js_1.registerMeetingIo)(io);
// Authenticate Meet Socket.IO namespace with JWT
io.use((socket, next) => {
    try {
        const authToken = socket.handshake.auth?.token;
        const headerAuth = socket.handshake.headers?.authorization;
        const token = authToken ||
            (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')
                ? headerAuth.slice(7)
                : undefined);
        if (!token) {
            next(new Error('Thiếu token xác thực'));
            return;
        }
        const payload = (0, auth_middleware_js_1.verifyAccessToken)(token);
        socket.data.user = payload;
        next();
    }
    catch {
        next(new Error('Token không hợp lệ hoặc đã hết hạn'));
    }
});
// Track participants per room: roomId → Map<socketId, { userId, userName }>
const rooms = new Map();
function getRoomParticipants(roomId) {
    const room = rooms.get(roomId);
    if (!room)
        return [];
    return Array.from(room.entries()).map(([socketId, info]) => ({
        socketId,
        userId: info.userId,
        userName: info.userName,
    }));
}
io.on('connection', (socket) => {
    const authUser = socket.data.user;
    if (!authUser) {
        socket.disconnect(true);
        return;
    }
    let joinedRoomId = null;
    const removeFromRoom = (roomId) => {
        const room = rooms.get(roomId);
        if (room) {
            room.delete(socket.id);
            if (room.size === 0)
                rooms.delete(roomId);
        }
        socket.to(roomId).emit('user-disconnected', socket.id);
        io.to(roomId).emit('room-participants', getRoomParticipants(roomId));
    };
    socket.on('join-room', async (roomId) => {
        if (typeof roomId !== 'string' || !roomId.trim())
            return;
        const cleanRoomId = roomId.trim();
        try {
            const meeting = await (0, meeting_service_js_1.getMeetingByCode)(cleanRoomId);
            if (!meeting) {
                socket.emit('room-ended', {
                    message: 'Không tìm thấy phòng học này.',
                });
                return;
            }
            const canAccess = await (0, class_service_js_1.checkUserAccessToClass)(authUser.userId, meeting.class_id);
            if (!canAccess) {
                socket.emit('room-ended', {
                    message: 'Bạn không thuộc lớp học của phòng học này.',
                });
                return;
            }
            if (new Date() > new Date(meeting.end_time)) {
                socket.emit('room-ended', {
                    message: 'Buổi học này đã quá thời gian kết thúc, không thể tham gia vào phòng.',
                    endTime: meeting.end_time,
                });
                return;
            }
        }
        catch {
            socket.emit('room-ended', {
                message: 'Không thể xác thực quyền vào phòng học. Vui lòng thử lại.',
            });
            return;
        }
        // Rời phòng cũ nếu socket này đã join phòng khác
        if (joinedRoomId && joinedRoomId !== cleanRoomId) {
            removeFromRoom(joinedRoomId);
            socket.leave(joinedRoomId);
        }
        joinedRoomId = cleanRoomId;
        socket.join(cleanRoomId);
        // Always use verified identity from JWT — never trust client-supplied userId/userName
        const verifiedUserId = String(authUser.userId);
        const verifiedUserName = authUser.name || 'Thành viên';
        if (!rooms.has(cleanRoomId))
            rooms.set(cleanRoomId, new Map());
        rooms.get(cleanRoomId).set(socket.id, {
            userId: verifiedUserId,
            userName: verifiedUserName,
        });
        // Người đã ở trong phòng sẽ là bên tạo offer tới người mới (khớp MeetingRoom.tsx)
        socket.to(cleanRoomId).emit('user-connected', socket.id, verifiedUserName);
        // Cập nhật danh sách người tham gia cho TOÀN BỘ phòng
        io.to(cleanRoomId).emit('room-participants', getRoomParticipants(cleanRoomId));
    });
    socket.on('leave-room', (roomId) => {
        if (!joinedRoomId || roomId !== joinedRoomId)
            return;
        removeFromRoom(joinedRoomId);
        socket.leave(joinedRoomId);
        joinedRoomId = null;
    });
    // ── Relay WebRTC signaling strictly within the same joined room ──
    const isPeerInSameRoom = (targetSocketId) => typeof targetSocketId === 'string' &&
        Boolean(joinedRoomId) &&
        Boolean(rooms.get(joinedRoomId)?.has(targetSocketId));
    socket.on('offer', (to, offer) => {
        if (!isPeerInSameRoom(to))
            return;
        io.to(to).emit('offer', socket.id, offer);
    });
    socket.on('answer', (to, answer) => {
        if (!isPeerInSameRoom(to))
            return;
        io.to(to).emit('answer', socket.id, answer);
    });
    socket.on('candidate', (to, candidate) => {
        if (!isPeerInSameRoom(to))
            return;
        io.to(to).emit('candidate', socket.id, candidate);
    });
    // ── Chat: relay qua socket để không phụ thuộc DataChannel ──
    socket.on('chat-message', (text) => {
        if (!joinedRoomId || typeof text !== 'string')
            return;
        const clean = text.trim().slice(0, 2000);
        if (!clean)
            return;
        const sender = rooms.get(joinedRoomId)?.get(socket.id)?.userName || authUser.name || 'Ẩn danh';
        socket.to(joinedRoomId).emit('chat-message', { sender, text: clean, timestamp: Date.now() });
    });
    socket.on('disconnect', () => {
        if (joinedRoomId) {
            removeFromRoom(joinedRoomId);
        }
    });
});
// ── Start & Graceful Shutdown ────────────────────────────────
let refreshCleanupTimer = null;
async function start() {
    try {
        (0, security_middleware_js_1.validateRequiredEnv)();
        await (0, database_js_1.testConnection)();
        await (0, face_profile_service_js_1.ensureFaceAttendanceTables)();
        await (0, schema_js_1.ensureAiRagTables)();
        await (0, grading_service_js_1.ensureGradingAuditSchema)();
        // Start background proctoring & AI ingestion jobs
        (0, proctoring_jobs_js_1.startProctoringJobs)();
        (0, ai_jobs_js_1.startAiJobs)();
        // Periodically purge expired refresh tokens
        void (0, auth_service_js_1.deleteExpiredRefreshTokens)().catch(() => { });
        refreshCleanupTimer = setInterval(() => {
            void (0, auth_service_js_1.deleteExpiredRefreshTokens)().catch(() => { });
        }, 6 * 60 * 60 * 1000);
        refreshCleanupTimer.unref();
        server.listen(PORT, () => {
            const proto = sslKeyPath ? 'https' : 'http';
            if (!isProd) {
                const ip = getWifiIP();
                console.log(`🚀 Backend running at: ${proto}://${ip ?? 'localhost'}:${PORT}`);
            }
            console.log(`   API base: ${proto}://localhost:${PORT}/api`);
        });
    }
    catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}
let shuttingDown = false;
async function shutdown(signal) {
    if (shuttingDown)
        return;
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down gracefully...`);
    if (refreshCleanupTimer)
        clearInterval(refreshCleanupTimer);
    io.close();
    server.close(async () => {
        try {
            await database_js_1.pool.end();
        }
        finally {
            process.exit(0);
        }
    });
    setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
function getWifiIP() {
    const ifaces = os_1.default.networkInterfaces();
    for (const name of ['Wi-Fi', 'en0', 'eth0']) {
        const iface = ifaces[name];
        if (iface) {
            for (const detail of iface) {
                if (detail.family === 'IPv4' && !detail.internal)
                    return detail.address;
            }
        }
    }
    return null;
}
start();
//# sourceMappingURL=server.js.map