import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import https from 'https';
import os from 'os';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';

import { pool, testConnection } from './config/database.js';
import { securityHeaders, validateRequiredEnv } from './middleware/security.middleware.js';
import { verifyAccessToken } from './middleware/auth.middleware.js';
import { HttpError } from './utils/http-error.js';
import authRoutes from './routes/auth.routes.js';
import classRoutes from './routes/class.routes.js';
import exerciseRoutes from './routes/exercise.routes.js';
import documentRoutes from './routes/document.routes.js';
import meetingRoutes from './routes/meeting.routes.js';
import fileRoutes from './routes/file.routes.js';
import { getMeetingByCode } from './services/meeting.service.js';
import { checkUserAccessToClass } from './services/class.service.js';
import { deleteExpiredRefreshTokens } from './services/auth.service.js';
import examRoutes from './routes/exam.routes.js';
import faceAttendanceRoutes from './routes/face-attendance.routes.js';
import aiRoutes from './routes/ai.routes.js';
import { registerMonitorNamespace } from './sockets/monitor.socket.js';
import { registerMeetingIo } from './sockets/attendance.socket.js';
import { ensureFaceAttendanceTables } from './services/face-profile.service.js';
import { ensureAiRagTables } from './services/ai/schema.js';
import { ensureGradingAuditSchema } from './services/exam/grading.service.js';
import { startProctoringJobs } from './jobs/proctoring.jobs.js';
import { startAiJobs } from './jobs/ai.jobs.js';
import type { AuthPayload } from './models/types.js';

const app = express();
const isProd = process.env.NODE_ENV === 'production';
const PORT = parseInt(process.env.PORT || '3001', 10);
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

function getAllowedOrigins(): string[] {
  const fromEnv = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const origins = new Set<string>([FRONTEND_URL, ...fromEnv]);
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
app.use(securityHeaders);
app.use(cors({
  origin: allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

// Ensure upload directories exist (neither is publicly served via express.static)
const UPLOADS_DIR = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const PRIVATE_UPLOADS_DIR = path.join(process.cwd(), 'private-uploads');
if (!fs.existsSync(PRIVATE_UPLOADS_DIR)) fs.mkdirSync(PRIVATE_UPLOADS_DIR, { recursive: true });

// ── API Routes ───────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/classes', classRoutes);
app.use('/api/exercises', exerciseRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/meetings', meetingRoutes);
app.use('/api/files', fileRoutes);
app.use('/api', faceAttendanceRoutes);
app.use('/api', aiRoutes);
app.use('/api', examRoutes);

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'ok', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'degraded', db: 'error', timestamp: new Date().toISOString() });
  }
});

// 404 JSON fallback for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ success: false, error: 'Không tìm thấy endpoint' });
});

// Global error handler (handles multer limits/filters & avoids leaking internals in prod)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Dung lượng tệp vượt quá giới hạn cho phép (tối đa 25MB).'
        : err.code === 'LIMIT_FILE_COUNT'
          ? 'Số lượng tệp vượt quá giới hạn cho phép.'
          : 'Lỗi tải tệp lên.';
    res.status(400).json({ success: false, error: msg });
    return;
  }
  if (err instanceof HttpError) {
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
let server: ReturnType<typeof createServer> | ReturnType<typeof https.createServer>;

const sslKeyPath = !isProd ? process.env.SSL_KEY_PATH : undefined;
const sslCertPath = !isProd ? process.env.SSL_CERT_PATH : undefined;

if (sslKeyPath && sslCertPath && fs.existsSync(sslKeyPath) && fs.existsSync(sslCertPath)) {
  const sslCredentials = {
    key: fs.readFileSync(sslKeyPath, 'utf8'),
    cert: fs.readFileSync(sslCertPath, 'utf8'),
  };
  server = https.createServer(sslCredentials, app);
  console.log('🔒 Running with HTTPS (dev)');
} else {
  server = createServer(app);
  if (!isProd) {
    console.log('⚠️  Running with HTTP (no SSL certs found)');
  }
}

// ── Socket.IO (WebRTC signaling + Proctoring monitor) ─────────
const io = new SocketIOServer(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

// Register proctoring monitor namespace & meeting attendance io
registerMonitorNamespace(io);
registerMeetingIo(io);

// Authenticate Meet Socket.IO namespace with JWT
io.use((socket, next) => {
  try {
    const authToken = socket.handshake.auth?.token as string | undefined;
    const headerAuth = socket.handshake.headers?.authorization;
    const token =
      authToken ||
      (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')
        ? headerAuth.slice(7)
        : undefined);
    if (!token) {
      next(new Error('Thiếu token xác thực'));
      return;
    }
    const payload = verifyAccessToken(token);
    socket.data.user = payload;
    next();
  } catch {
    next(new Error('Token không hợp lệ hoặc đã hết hạn'));
  }
});

// Track participants per room: roomId → Map<socketId, { userId, userName }>
const rooms = new Map<string, Map<string, { userId: string; userName: string }>>();

function getRoomParticipants(roomId: string) {
  const room = rooms.get(roomId);
  if (!room) return [];
  return Array.from(room.entries()).map(([socketId, info]) => ({
    socketId,
    userId: info.userId,
    userName: info.userName,
  }));
}

io.on('connection', (socket) => {
  const authUser = socket.data.user as AuthPayload | undefined;
  if (!authUser) {
    socket.disconnect(true);
    return;
  }

  let joinedRoomId: string | null = null;

  const removeFromRoom = (roomId: string) => {
    const room = rooms.get(roomId);
    if (room) {
      room.delete(socket.id);
      if (room.size === 0) rooms.delete(roomId);
    }
    socket.to(roomId).emit('user-disconnected', socket.id);
    io.to(roomId).emit('room-participants', getRoomParticipants(roomId));
  };

  socket.on('join-room', async (roomId: string) => {
    if (typeof roomId !== 'string' || !roomId.trim()) return;
    const cleanRoomId = roomId.trim();

    try {
      const meeting = await getMeetingByCode(cleanRoomId);
      if (!meeting) {
        socket.emit('room-ended', {
          message: 'Không tìm thấy phòng học này.',
        });
        return;
      }

      const canAccess = await checkUserAccessToClass(authUser.userId, meeting.class_id);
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
    } catch {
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

    if (!rooms.has(cleanRoomId)) rooms.set(cleanRoomId, new Map());
    rooms.get(cleanRoomId)!.set(socket.id, {
      userId: verifiedUserId,
      userName: verifiedUserName,
    });

    // Người đã ở trong phòng sẽ là bên tạo offer tới người mới (khớp MeetingRoom.tsx)
    socket.to(cleanRoomId).emit('user-connected', socket.id, verifiedUserName);

    // Cập nhật danh sách người tham gia cho TOÀN BỘ phòng
    io.to(cleanRoomId).emit('room-participants', getRoomParticipants(cleanRoomId));
  });

  socket.on('leave-room', (roomId: string) => {
    if (!joinedRoomId || roomId !== joinedRoomId) return;
    removeFromRoom(joinedRoomId);
    socket.leave(joinedRoomId);
    joinedRoomId = null;
  });

  // ── Relay WebRTC signaling strictly within the same joined room ──
  const isPeerInSameRoom = (targetSocketId: unknown): targetSocketId is string =>
    typeof targetSocketId === 'string' &&
    Boolean(joinedRoomId) &&
    Boolean(rooms.get(joinedRoomId!)?.has(targetSocketId));

  socket.on('offer', (to: string, offer: unknown) => {
    if (!isPeerInSameRoom(to)) return;
    io.to(to).emit('offer', socket.id, offer);
  });
  socket.on('answer', (to: string, answer: unknown) => {
    if (!isPeerInSameRoom(to)) return;
    io.to(to).emit('answer', socket.id, answer);
  });
  socket.on('candidate', (to: string, candidate: unknown) => {
    if (!isPeerInSameRoom(to)) return;
    io.to(to).emit('candidate', socket.id, candidate);
  });

  // ── Chat: relay qua socket để không phụ thuộc DataChannel ──
  socket.on('chat-message', (text: unknown) => {
    if (!joinedRoomId || typeof text !== 'string') return;
    const clean = text.trim().slice(0, 2000);
    if (!clean) return;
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
let refreshCleanupTimer: NodeJS.Timeout | null = null;

async function start() {
  try {
    validateRequiredEnv();
    await testConnection();
    await ensureFaceAttendanceTables();
    await ensureAiRagTables();
    await ensureGradingAuditSchema();
    // Start background proctoring & AI ingestion jobs
    startProctoringJobs();
    startAiJobs();

    // Periodically purge expired refresh tokens
    void deleteExpiredRefreshTokens().catch(() => {});
    refreshCleanupTimer = setInterval(() => {
      void deleteExpiredRefreshTokens().catch(() => {});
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
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}, shutting down gracefully...`);
  if (refreshCleanupTimer) clearInterval(refreshCleanupTimer);
  io.close();
  server.close(async () => {
    try {
      await pool.end();
    } finally {
      process.exit(0);
    }
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

function getWifiIP(): string | null {
  const ifaces = os.networkInterfaces();
  for (const name of ['Wi-Fi', 'en0', 'eth0']) {
    const iface = ifaces[name];
    if (iface) {
      for (const detail of iface) {
        if (detail.family === 'IPv4' && !detail.internal) return detail.address;
      }
    }
  }
  return null;
}

start();
