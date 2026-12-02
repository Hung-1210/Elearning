"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.signupLecturer = signupLecturer;
exports.loginUser = loginUser;
exports.signupAndAddStudentToClass = signupAndAddStudentToClass;
exports.saveRefreshToken = saveRefreshToken;
exports.findRefreshToken = findRefreshToken;
exports.deleteRefreshToken = deleteRefreshToken;
exports.deleteRefreshTokenById = deleteRefreshTokenById;
exports.deleteAllUserRefreshTokens = deleteAllUserRefreshTokens;
exports.deleteExpiredRefreshTokens = deleteExpiredRefreshTokens;
exports.getUserProfileInfo = getUserProfileInfo;
exports.updateUserName = updateUserName;
exports.changeUserPassword = changeUserPassword;
const bcrypt_1 = __importDefault(require("bcrypt"));
const database_js_1 = require("../config/database.js");
const security_middleware_js_1 = require("../middleware/security.middleware.js");
const SALT_ROUNDS = 12;
async function signupLecturer(name, loginId, password) {
    const cleanName = name.trim();
    const cleanLoginId = loginId.trim();
    if (!cleanName || !cleanLoginId) {
        throw new Error('Vui lòng điền đầy đủ họ tên và tên đăng nhập');
    }
    if (password.length < 6) {
        throw new Error('Mật khẩu phải có tối thiểu 6 ký tự');
    }
    const hashedPassword = await bcrypt_1.default.hash(password, SALT_ROUNDS);
    return (0, database_js_1.withTransaction)(async (client) => {
        const existing = await client.query('SELECT id FROM user_login_id WHERE login_id = $1', [cleanLoginId]);
        if (existing.rows.length > 0) {
            throw new Error('Tên đăng nhập đã tồn tại');
        }
        const userRes = await client.query(`INSERT INTO users (is_lecturer, name, password) VALUES (TRUE, $1, $2) RETURNING *`, [cleanName, hashedPassword]);
        const userRow = userRes.rows[0];
        if (!userRow)
            throw new Error('Không thể tạo tài khoản');
        await client.query('INSERT INTO lecturers (id) VALUES ($1)', [userRow.id]);
        await client.query('INSERT INTO user_login_id (user_id, login_id) VALUES ($1, $2)', [userRow.id, cleanLoginId]);
        return {
            userId: userRow.id,
            name: userRow.name,
            isLecturer: true,
        };
    });
}
async function loginUser(loginId, enteredPassword) {
    const row = await (0, database_js_1.queryOne)(`SELECT u.id, u.name, u.password, u.is_lecturer, ul.login_id
     FROM users u
     JOIN user_login_id ul ON u.id = ul.user_id
     WHERE ul.login_id = $1`, [loginId.trim()]);
    // Unified error message to prevent account enumeration
    if (!row) {
        throw new Error('Tên đăng nhập hoặc mật khẩu không chính xác');
    }
    const passwordIsCorrect = await bcrypt_1.default.compare(enteredPassword, row.password);
    if (!passwordIsCorrect) {
        throw new Error('Tên đăng nhập hoặc mật khẩu không chính xác');
    }
    return {
        userId: row.id,
        name: row.name,
        isLecturer: row.is_lecturer,
    };
}
async function signupAndAddStudentToClass(name, loginId, password, classId) {
    const cleanLoginId = loginId.trim();
    const existingLogin = await (0, database_js_1.queryOne)('SELECT user_id FROM user_login_id WHERE login_id = $1', [cleanLoginId]);
    if (existingLogin) {
        const inClass = await (0, database_js_1.queryOne)('SELECT 1 FROM classes_n_students WHERE class_id = $1 AND student_id = $2', [classId, existingLogin.user_id]);
        if (inClass)
            throw new Error('Học viên đã có mặt trong lớp');
        throw new Error('Học viên đã có tài khoản từ trước');
    }
    const hashedPassword = await bcrypt_1.default.hash(password, SALT_ROUNDS);
    await (0, database_js_1.withTransaction)(async (client) => {
        const userRes = await client.query(`INSERT INTO users (is_lecturer, name, password) VALUES (FALSE, $1, $2) RETURNING *`, [name.trim(), hashedPassword]);
        const userRow = userRes.rows[0];
        if (!userRow)
            throw new Error('Không thể tạo tài khoản');
        await client.query('INSERT INTO students (id) VALUES ($1)', [userRow.id]);
        await client.query('INSERT INTO user_login_id (user_id, login_id) VALUES ($1, $2)', [userRow.id, cleanLoginId]);
        await client.query('INSERT INTO classes_n_students (class_id, student_id) VALUES ($1, $2)', [classId, userRow.id]);
    });
}
async function saveRefreshToken(userId, token, expiresAt) {
    const tokenHash = (0, security_middleware_js_1.sha256Hex)(token);
    await (0, database_js_1.query)('INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)', [userId, tokenHash, expiresAt]);
}
async function findRefreshToken(token) {
    const tokenHash = (0, security_middleware_js_1.sha256Hex)(token);
    // Matches hashed token (new) or legacy plaintext token (backward-compatible)
    return (0, database_js_1.queryOne)('SELECT id, user_id, expires_at FROM refresh_tokens WHERE token = $1 OR token = $2', [tokenHash, token]);
}
async function deleteRefreshToken(token) {
    const tokenHash = (0, security_middleware_js_1.sha256Hex)(token);
    await (0, database_js_1.query)('DELETE FROM refresh_tokens WHERE token = $1 OR token = $2', [tokenHash, token]);
}
async function deleteRefreshTokenById(id) {
    await (0, database_js_1.query)('DELETE FROM refresh_tokens WHERE id = $1', [id]);
}
async function deleteAllUserRefreshTokens(userId) {
    await (0, database_js_1.query)('DELETE FROM refresh_tokens WHERE user_id = $1', [userId]);
}
async function deleteExpiredRefreshTokens() {
    await (0, database_js_1.query)('DELETE FROM refresh_tokens WHERE expires_at < NOW()');
}
async function getUserProfileInfo(userId) {
    const row = await (0, database_js_1.queryOne)(`SELECT u.id, u.name, u.is_lecturer, ul.login_id
       FROM users u
       LEFT JOIN user_login_id ul ON ul.user_id = u.id
      WHERE u.id = $1`, [userId]);
    if (!row)
        return null;
    return {
        userId: row.id,
        name: row.name,
        isLecturer: row.is_lecturer,
        loginId: row.login_id ?? '',
    };
}
async function updateUserName(userId, newName) {
    const cleanName = newName.trim();
    if (!cleanName || cleanName.length < 2) {
        throw new Error('Họ và tên phải có ít nhất 2 ký tự');
    }
    if (cleanName.length > 100) {
        throw new Error('Họ và tên không được vượt quá 100 ký tự');
    }
    await (0, database_js_1.query)('UPDATE users SET name = $2 WHERE id = $1', [userId, cleanName]);
    return getUserProfileInfo(userId);
}
async function changeUserPassword(userId, currentPassword, newPassword) {
    if (!currentPassword || !newPassword) {
        throw new Error('Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới');
    }
    if (newPassword.length < 6) {
        throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự');
    }
    if (currentPassword === newPassword) {
        throw new Error('Mật khẩu mới phải khác mật khẩu hiện tại');
    }
    const userRow = await (0, database_js_1.queryOne)('SELECT id, password FROM users WHERE id = $1', [userId]);
    if (!userRow) {
        throw new Error('Không tìm thấy tài khoản người dùng');
    }
    const isMatch = await bcrypt_1.default.compare(currentPassword, userRow.password);
    if (!isMatch) {
        throw new Error('Mật khẩu hiện tại không chính xác');
    }
    const hashedNewPassword = await bcrypt_1.default.hash(newPassword, SALT_ROUNDS);
    await (0, database_js_1.withTransaction)(async (client) => {
        await client.query('UPDATE users SET password = $2 WHERE id = $1', [userId, hashedNewPassword]);
        // Revoke all old refresh tokens across devices after password change
        await client.query('DELETE FROM refresh_tokens WHERE user_id = $1', [userId]);
    });
}
//# sourceMappingURL=auth.service.js.map