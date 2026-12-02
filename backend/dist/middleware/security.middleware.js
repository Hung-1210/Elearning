"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.safeEqualString = safeEqualString;
exports.sha256Hex = sha256Hex;
exports.validateRequiredEnv = validateRequiredEnv;
exports.securityHeaders = securityHeaders;
exports.createRateLimiter = createRateLimiter;
exports.parseDurationToMs = parseDurationToMs;
const node_crypto_1 = __importDefault(require("node:crypto"));
/**
 * Constant-time string comparison (hashes both inputs with SHA-256 first
 * so mismatched lengths don't leak timing info).
 */
function safeEqualString(a, b) {
    const hashA = node_crypto_1.default.createHash('sha256').update(a, 'utf8').digest();
    const hashB = node_crypto_1.default.createHash('sha256').update(b, 'utf8').digest();
    return node_crypto_1.default.timingSafeEqual(hashA, hashB);
}
/** SHA-256 hex digest for storing sensitive tokens safely in DB */
function sha256Hex(value) {
    return node_crypto_1.default.createHash('sha256').update(value, 'utf8').digest('hex');
}
/**
 * Validate required environment variables on startup.
 * Fails fast in production if secrets are missing or weak.
 */
function validateRequiredEnv() {
    const isProd = process.env.NODE_ENV === 'production';
    const jwtSecret = (process.env.JWT_SECRET ?? '').trim();
    const jwtRefreshSecret = (process.env.JWT_REFRESH_SECRET ?? '').trim();
    const errors = [];
    if (!jwtSecret)
        errors.push('Thiếu biến môi trường JWT_SECRET');
    if (!jwtRefreshSecret)
        errors.push('Thiếu biến môi trường JWT_REFRESH_SECRET');
    if (jwtSecret && jwtRefreshSecret && jwtSecret === jwtRefreshSecret) {
        errors.push('JWT_SECRET và JWT_REFRESH_SECRET không được giống nhau');
    }
    if (isProd) {
        if (jwtSecret.length < 32) {
            errors.push('JWT_SECRET phải dài tối thiểu 32 ký tự trong production');
        }
        if (jwtRefreshSecret.length < 32) {
            errors.push('JWT_REFRESH_SECRET phải dài tối thiểu 32 ký tự trong production');
        }
        if (jwtSecret.includes('change_in_production') ||
            jwtRefreshSecret.includes('change_in_production')) {
            errors.push('Vui lòng thay đổi JWT_SECRET/JWT_REFRESH_SECRET mặc định trước khi chạy production');
        }
        if (process.env.ALLOW_LECTURER_SIGNUP !== 'false') {
            const inviteCode = (process.env.LECTURER_INVITE_CODE ?? '').trim();
            if (inviteCode &&
                (inviteCode.length < 16 || inviteCode.includes('change_me'))) {
                errors.push('LECTURER_INVITE_CODE phải dài tối thiểu 16 ký tự và khác giá trị mẫu trong production');
            }
        }
    }
    if (errors.length > 0) {
        const msg = errors.join('; ');
        if (isProd || !jwtSecret || !jwtRefreshSecret) {
            throw new Error(`Cấu hình môi trường không hợp lệ: ${msg}`);
        }
        console.warn(`⚠️  Cảnh báo cấu hình bảo mật (dev): ${msg}`);
    }
}
/** Lightweight Helmet-equivalent HTTP security headers middleware */
function securityHeaders(req, res, next) {
    res.removeHeader('X-Powered-By');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-XSS-Protection', '0');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), display-capture=(self)');
    if (process.env.NODE_ENV === 'production' || req.secure) {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
}
/**
 * Memory-safe in-memory sliding-window rate limiter with periodic bucket pruning.
 */
function createRateLimiter(opts) {
    const buckets = new Map();
    const cleanupIntervalMs = Math.max(opts.windowMs * 2, 60_000);
    const timer = setInterval(() => {
        const cutoff = Date.now() - opts.windowMs;
        for (const [key, timestamps] of buckets.entries()) {
            const active = timestamps.filter((t) => t > cutoff);
            if (active.length === 0) {
                buckets.delete(key);
            }
            else {
                buckets.set(key, active);
            }
        }
    }, cleanupIntervalMs);
    timer.unref();
    return (req, res, next) => {
        const key = opts.keyGenerator ? opts.keyGenerator(req) : req.ip || 'unknown';
        const now = Date.now();
        const cutoff = now - opts.windowMs;
        const prev = (buckets.get(key) ?? []).filter((t) => t > cutoff);
        if (prev.length >= opts.max) {
            res.status(429).json({
                success: false,
                error: opts.message || 'Thao tác quá nhanh, vui lòng thử lại sau giây lát.',
            });
            return;
        }
        prev.push(now);
        buckets.set(key, prev);
        next();
    };
}
/** Parse simple duration strings like "7d", "24h", "30m" into milliseconds */
function parseDurationToMs(raw, fallbackMs) {
    if (!raw)
        return fallbackMs;
    const match = raw.trim().match(/^(\d+)\s*([smhd])$/i);
    if (!match)
        return fallbackMs;
    const value = Number(match[1]);
    const unit = match[2].toLowerCase();
    const multipliers = {
        s: 1000,
        m: 60 * 1000,
        h: 60 * 60 * 1000,
        d: 24 * 60 * 60 * 1000,
    };
    return value * (multipliers[unit] ?? 1000);
}
//# sourceMappingURL=security.middleware.js.map