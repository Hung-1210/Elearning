"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authController = __importStar(require("../controllers/auth.controller.js"));
const auth_middleware_js_1 = require("../middleware/auth.middleware.js");
const security_middleware_js_1 = require("../middleware/security.middleware.js");
const router = (0, express_1.Router)();
const signupRateLimit = (0, security_middleware_js_1.createRateLimiter)({
    windowMs: 60_000,
    max: 5,
    keyGenerator: (req) => `signup:${req.ip}`,
    message: 'Quá nhiều lượt thử đăng ký. Vui lòng thử lại sau 1 phút.',
});
const loginRateLimit = (0, security_middleware_js_1.createRateLimiter)({
    windowMs: 60_000,
    max: 10,
    keyGenerator: (req) => `login:${req.ip}:${String(req.body?.loginId ?? '').trim().toLowerCase().slice(0, 64)}`,
    message: 'Quá nhiều lần đăng nhập thất bại. Vui lòng thử lại sau 1 phút.',
});
const refreshRateLimit = (0, security_middleware_js_1.createRateLimiter)({
    windowMs: 60_000,
    max: 30,
    keyGenerator: (req) => `refresh:${req.ip}`,
    message: 'Quá nhiều yêu cầu làm mới phiên. Vui lòng thử lại sau giây lát.',
});
router.post('/signup', signupRateLimit, authController.signup);
router.post('/login', loginRateLimit, authController.login);
router.post('/refresh', refreshRateLimit, authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', auth_middleware_js_1.requireLogin, authController.getMe);
router.put('/profile', auth_middleware_js_1.requireLogin, authController.updateProfile);
router.put('/change-password', auth_middleware_js_1.requireLogin, authController.changePassword);
exports.default = router;
//# sourceMappingURL=auth.routes.js.map