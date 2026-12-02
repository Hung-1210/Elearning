import type { Request, Response, NextFunction } from 'express';
/**
 * Constant-time string comparison (hashes both inputs with SHA-256 first
 * so mismatched lengths don't leak timing info).
 */
export declare function safeEqualString(a: string, b: string): boolean;
/** SHA-256 hex digest for storing sensitive tokens safely in DB */
export declare function sha256Hex(value: string): string;
/**
 * Validate required environment variables on startup.
 * Fails fast in production if secrets are missing or weak.
 */
export declare function validateRequiredEnv(): void;
/** Lightweight Helmet-equivalent HTTP security headers middleware */
export declare function securityHeaders(req: Request, res: Response, next: NextFunction): void;
export interface RateLimiterOptions {
    windowMs: number;
    max: number;
    keyGenerator?: (req: Request) => string;
    message?: string;
}
/**
 * Memory-safe in-memory sliding-window rate limiter with periodic bucket pruning.
 */
export declare function createRateLimiter(opts: RateLimiterOptions): (req: Request, res: Response, next: NextFunction) => void;
/** Parse simple duration strings like "7d", "24h", "30m" into milliseconds */
export declare function parseDurationToMs(raw: string | undefined, fallbackMs: number): number;
//# sourceMappingURL=security.middleware.d.ts.map