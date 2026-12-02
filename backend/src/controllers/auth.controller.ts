import { Request, Response, CookieOptions } from 'express';
import * as authService from '../services/auth.service.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../middleware/auth.middleware.js';
import { parseDurationToMs, safeEqualString, sha256Hex } from '../middleware/security.middleware.js';
import { ApiResponse, AuthPayload } from '../models/types.js';

const REFRESH_TOKEN_COOKIE = 'refreshToken';
const DEFAULT_REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const REFRESH_ROTATION_GRACE_MS = 20_000; // 20s grace window for concurrent/StrictMode refreshes

interface RotatedSessionCache {
  accessToken: string;
  refreshToken: string;
  user: AuthPayload;
  expiresAt: number;
}

const rotatedRefreshGrace = new Map<string, RotatedSessionCache>();
const graceCleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rotatedRefreshGrace.entries()) {
    if (v.expiresAt <= now) rotatedRefreshGrace.delete(k);
  }
}, 60_000);
graceCleanupTimer.unref();

function getRefreshTtlMs(): number {
  return parseDurationToMs(process.env.JWT_REFRESH_EXPIRES_IN, DEFAULT_REFRESH_TTL_MS);
}

function getRefreshCookieOptions(): CookieOptions {
  const isProd = process.env.NODE_ENV === 'production';
  const sameSiteRaw = (process.env.COOKIE_SAMESITE || 'lax').toLowerCase();
  const sameSite: CookieOptions['sameSite'] =
    sameSiteRaw === 'none' ? 'none' : sameSiteRaw === 'strict' ? 'strict' : 'lax';
  return {
    httpOnly: true,
    secure: isProd || sameSite === 'none',
    sameSite,
    maxAge: getRefreshTtlMs(),
    path: '/api/auth',
  };
}

function clearRefreshCookie(res: Response): void {
  const opts = getRefreshCookieOptions();
  res.clearCookie(REFRESH_TOKEN_COOKIE, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
  });
  // Also clear legacy root-path cookie if present
  res.clearCookie(REFRESH_TOKEN_COOKIE, { path: '/' });
}

export async function signup(req: Request, res: Response): Promise<void> {
  try {
    if (process.env.ALLOW_LECTURER_SIGNUP === 'false') {
      res.status(403).json({
        success: false,
        error: 'Chức năng đăng ký tài khoản giảng viên hiện đang tạm khóa',
      });
      return;
    }

    const expectedInviteCode = (process.env.LECTURER_INVITE_CODE ?? '').trim();
    if (!expectedInviteCode) {
      res.status(403).json({
        success: false,
        error: 'Hệ thống chưa cấu hình mã mời giảng viên. Vui lòng liên hệ quản trị viên.',
      });
      return;
    }

    const { name, loginId, password, inviteCode } = req.body;
    if (!name || !loginId || !password || !inviteCode) {
      res.status(400).json({ success: false, error: 'Vui lòng điền đầy đủ thông tin và mã mời' });
      return;
    }

    if (!safeEqualString(String(inviteCode).trim(), expectedInviteCode)) {
      res.status(403).json({ success: false, error: 'Mã mời giảng viên không hợp lệ' });
      return;
    }

    const payload = await authService.signupLecturer(
      String(name),
      String(loginId),
      String(password),
    );
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    const expiresAt = new Date(Date.now() + getRefreshTtlMs());
    await authService.saveRefreshToken(payload.userId, refreshToken, expiresAt);

    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, getRefreshCookieOptions());

    res.json({
      success: true,
      data: { accessToken, user: payload },
    } satisfies ApiResponse);
  } catch (error) {
    const knownMessages = [
      'Tên đăng nhập đã tồn tại',
      'Vui lòng điền đầy đủ họ tên và tên đăng nhập',
      'Mật khẩu phải có tối thiểu 6 ký tự',
    ];
    const msg = error instanceof Error && knownMessages.includes(error.message)
      ? error.message
      : 'Không thể tạo tài khoản';
    res.status(400).json({ success: false, error: msg });
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { loginId, password } = req.body;
    if (!loginId || !password) {
      res.status(400).json({ success: false, error: 'Vui lòng điền đầy đủ thông tin' });
      return;
    }

    const payload = await authService.loginUser(String(loginId), String(password));
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    const expiresAt = new Date(Date.now() + getRefreshTtlMs());
    await authService.saveRefreshToken(payload.userId, refreshToken, expiresAt);

    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, getRefreshCookieOptions());

    res.json({
      success: true,
      data: { accessToken, user: payload },
    } satisfies ApiResponse);
  } catch {
    res.status(401).json({ success: false, error: 'Tên đăng nhập hoặc mật khẩu không chính xác' });
  }
}

export async function refresh(req: Request, res: Response): Promise<void> {
  try {
    const token = req.cookies?.[REFRESH_TOKEN_COOKIE];
    if (!token) {
      res.status(401).json({ success: false, error: 'Không có refresh token' });
      return;
    }

    const tokenHash = sha256Hex(token);
    const cached = rotatedRefreshGrace.get(tokenHash);
    if (cached && cached.expiresAt > Date.now()) {
      res.cookie(REFRESH_TOKEN_COOKIE, cached.refreshToken, getRefreshCookieOptions());
      res.json({ success: true, data: { accessToken: cached.accessToken, user: cached.user } });
      return;
    }

    // Verify refresh token exists in DB
    const storedToken = await authService.findRefreshToken(token);
    if (!storedToken || new Date(storedToken.expires_at) < new Date()) {
      if (storedToken) {
        await authService.deleteRefreshTokenById(storedToken.id).catch(() => {});
      }
      clearRefreshCookie(res);
      res.status(401).json({ success: false, error: 'Refresh token không hợp lệ hoặc đã hết hạn' });
      return;
    }

    const decoded = verifyRefreshToken(token) as AuthPayload;

    // Re-read user from DB so deleted users or role changes take effect immediately
    const profile = await authService.getUserProfileInfo(decoded.userId);
    if (!profile) {
      await authService.deleteRefreshTokenById(storedToken.id).catch(() => {});
      clearRefreshCookie(res);
      res.status(401).json({ success: false, error: 'Tài khoản không còn tồn tại' });
      return;
    }

    const freshPayload: AuthPayload = {
      userId: profile.userId,
      name: profile.name,
      isLecturer: profile.isLecturer,
    };

    // Rotate refresh token: revoke old row and issue a new one (with short grace window for concurrent tabs/StrictMode)
    await authService.deleteRefreshTokenById(storedToken.id);
    const newAccessToken = generateAccessToken(freshPayload);
    const newRefreshToken = generateRefreshToken(freshPayload);
    const expiresAt = new Date(Date.now() + getRefreshTtlMs());
    await authService.saveRefreshToken(freshPayload.userId, newRefreshToken, expiresAt);

    rotatedRefreshGrace.set(tokenHash, {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: freshPayload,
      expiresAt: Date.now() + REFRESH_ROTATION_GRACE_MS,
    });

    res.cookie(REFRESH_TOKEN_COOKIE, newRefreshToken, getRefreshCookieOptions());

    res.json({ success: true, data: { accessToken: newAccessToken, user: freshPayload } });
  } catch {
    clearRefreshCookie(res);
    res.status(401).json({ success: false, error: 'Token không hợp lệ' });
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  try {
    const token = req.cookies?.[REFRESH_TOKEN_COOKIE];
    if (token) {
      await authService.deleteRefreshToken(token);
    }
    clearRefreshCookie(res);
    res.json({ success: true, message: 'Đã đăng xuất' });
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function getMe(req: Request, res: Response): Promise<void> {
  try {
    const profile = await authService.getUserProfileInfo(req.user!.userId);
    res.json({ success: true, data: { user: profile ?? req.user } });
  } catch {
    res.json({ success: true, data: { user: req.user } });
  }
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
  try {
    const name = String(req.body?.name ?? '');
    const updated = await authService.updateUserName(req.user!.userId, name);
    if (!updated) {
      res.status(404).json({ success: false, error: 'Không tìm thấy tài khoản' });
      return;
    }
    res.json({
      success: true,
      message: 'Cập nhật hồ sơ thành công!',
      data: { user: updated },
    } satisfies ApiResponse);
  } catch (error) {
    const known = [
      'Họ và tên phải có ít nhất 2 ký tự',
      'Họ và tên không được vượt quá 100 ký tự',
    ];
    const message =
      error instanceof Error && known.includes(error.message)
        ? error.message
        : 'Không thể cập nhật hồ sơ';
    res.status(400).json({ success: false, error: message });
  }
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  try {
    const { currentPassword, newPassword } = req.body;
    await authService.changeUserPassword(
      req.user!.userId,
      String(currentPassword ?? ''),
      String(newPassword ?? ''),
    );

    // Issue fresh refresh token for current session (all other sessions were revoked)
    const freshPayload: AuthPayload = {
      userId: req.user!.userId,
      name: req.user!.name,
      isLecturer: req.user!.isLecturer,
    };
    const newRefreshToken = generateRefreshToken(freshPayload);
    const expiresAt = new Date(Date.now() + getRefreshTtlMs());
    await authService.saveRefreshToken(freshPayload.userId, newRefreshToken, expiresAt);
    res.cookie(REFRESH_TOKEN_COOKIE, newRefreshToken, getRefreshCookieOptions());

    res.json({
      success: true,
      message: 'Đổi mật khẩu thành công!',
    } satisfies ApiResponse);
  } catch (error) {
    const knownMessages = [
      'Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới',
      'Mật khẩu mới phải có ít nhất 6 ký tự',
      'Mật khẩu mới phải khác mật khẩu hiện tại',
      'Không tìm thấy tài khoản người dùng',
      'Mật khẩu hiện tại không chính xác',
    ];
    const message =
      error instanceof Error && knownMessages.includes(error.message)
        ? error.message
        : 'Không thể đổi mật khẩu';
    res.status(400).json({ success: false, error: message });
  }
}
