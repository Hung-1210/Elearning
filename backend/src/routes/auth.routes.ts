import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireLogin } from '../middleware/auth.middleware.js';
import { createRateLimiter } from '../middleware/security.middleware.js';

const router = Router();

const signupRateLimit = createRateLimiter({
  windowMs: 60_000,
  max: 5,
  keyGenerator: (req) => `signup:${req.ip}`,
  message: 'Quá nhiều lượt thử đăng ký. Vui lòng thử lại sau 1 phút.',
});

const loginRateLimit = createRateLimiter({
  windowMs: 60_000,
  max: 10,
  keyGenerator: (req) =>
    `login:${req.ip}:${String(req.body?.loginId ?? '').trim().toLowerCase().slice(0, 64)}`,
  message: 'Quá nhiều lần đăng nhập thất bại. Vui lòng thử lại sau 1 phút.',
});

const refreshRateLimit = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  keyGenerator: (req) => `refresh:${req.ip}`,
  message: 'Quá nhiều yêu cầu làm mới phiên. Vui lòng thử lại sau giây lát.',
});

router.post('/signup', signupRateLimit, authController.signup);
router.post('/login', loginRateLimit, authController.login);
router.post('/refresh', refreshRateLimit, authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', requireLogin, authController.getMe);
router.put('/profile', requireLogin, authController.updateProfile);
router.put('/change-password', requireLogin, authController.changePassword);

export default router;
