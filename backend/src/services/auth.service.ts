import bcrypt from 'bcrypt';
import { query, queryOne, withTransaction } from '../config/database.js';
import { sha256Hex } from '../middleware/security.middleware.js';
import { UserRow, LoginIdRow, AuthPayload } from '../models/types.js';

const SALT_ROUNDS = 12;

export async function signupLecturer(
  name: string,
  loginId: string,
  password: string
): Promise<AuthPayload> {
  const cleanName = name.trim();
  const cleanLoginId = loginId.trim();

  if (!cleanName || !cleanLoginId) {
    throw new Error('Vui lòng điền đầy đủ họ tên và tên đăng nhập');
  }
  if (password.length < 6) {
    throw new Error('Mật khẩu phải có tối thiểu 6 ký tự');
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  return withTransaction(async (client) => {
    const existing = await client.query<LoginIdRow>(
      'SELECT id FROM user_login_id WHERE login_id = $1',
      [cleanLoginId]
    );
    if (existing.rows.length > 0) {
      throw new Error('Tên đăng nhập đã tồn tại');
    }

    const userRes = await client.query<UserRow>(
      `INSERT INTO users (is_lecturer, name, password) VALUES (TRUE, $1, $2) RETURNING *`,
      [cleanName, hashedPassword]
    );
    const userRow = userRes.rows[0];
    if (!userRow) throw new Error('Không thể tạo tài khoản');

    await client.query('INSERT INTO lecturers (id) VALUES ($1)', [userRow.id]);
    await client.query(
      'INSERT INTO user_login_id (user_id, login_id) VALUES ($1, $2)',
      [userRow.id, cleanLoginId]
    );

    return {
      userId: userRow.id,
      name: userRow.name,
      isLecturer: true,
    };
  });
}

export async function loginUser(
  loginId: string,
  enteredPassword: string
): Promise<AuthPayload> {
  const row = await queryOne<{
    id: number;
    name: string;
    password: string;
    is_lecturer: boolean;
    login_id: string;
  }>(
    `SELECT u.id, u.name, u.password, u.is_lecturer, ul.login_id
     FROM users u
     JOIN user_login_id ul ON u.id = ul.user_id
     WHERE ul.login_id = $1`,
    [loginId.trim()]
  );

  // Unified error message to prevent account enumeration
  if (!row) {
    throw new Error('Tên đăng nhập hoặc mật khẩu không chính xác');
  }

  const passwordIsCorrect = await bcrypt.compare(enteredPassword, row.password);
  if (!passwordIsCorrect) {
    throw new Error('Tên đăng nhập hoặc mật khẩu không chính xác');
  }

  return {
    userId: row.id,
    name: row.name,
    isLecturer: row.is_lecturer,
  };
}

export async function signupAndAddStudentToClass(
  name: string,
  loginId: string,
  password: string,
  classId: number
): Promise<void> {
  const cleanLoginId = loginId.trim();
  const existingLogin = await queryOne<{ user_id: number }>(
    'SELECT user_id FROM user_login_id WHERE login_id = $1',
    [cleanLoginId]
  );

  if (existingLogin) {
    const inClass = await queryOne(
      'SELECT 1 FROM classes_n_students WHERE class_id = $1 AND student_id = $2',
      [classId, existingLogin.user_id]
    );
    if (inClass) throw new Error('Học viên đã có mặt trong lớp');

    const isStudent = await queryOne('SELECT 1 FROM students WHERE id = $1', [existingLogin.user_id]);
    if (!isStudent) throw new Error('Không phải tài khoản sinh viên, chưa thêm');

    await query(
      'INSERT INTO classes_n_students (class_id, student_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [classId, existingLogin.user_id]
    );
    throw new Error('Đã có tài khoản, đã thêm vào lớp (dùng mật khẩu hiện tại)');
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  await withTransaction(async (client) => {
    const userRes = await client.query<UserRow>(
      `INSERT INTO users (is_lecturer, name, password) VALUES (FALSE, $1, $2) RETURNING *`,
      [name.trim(), hashedPassword]
    );
    const userRow = userRes.rows[0];
    if (!userRow) throw new Error('Không thể tạo tài khoản');

    await client.query('INSERT INTO students (id) VALUES ($1)', [userRow.id]);
    await client.query(
      'INSERT INTO user_login_id (user_id, login_id) VALUES ($1, $2)',
      [userRow.id, cleanLoginId]
    );
    await client.query(
      'INSERT INTO classes_n_students (class_id, student_id) VALUES ($1, $2)',
      [classId, userRow.id]
    );
  });
}

export async function saveRefreshToken(
  userId: number,
  token: string,
  expiresAt: Date
): Promise<void> {
  const tokenHash = sha256Hex(token);
  await query(
    'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
    [userId, tokenHash, expiresAt]
  );
}

export async function findRefreshToken(token: string) {
  const tokenHash = sha256Hex(token);
  // Matches hashed token (new) or legacy plaintext token (backward-compatible)
  return queryOne<{ id: number; user_id: number; expires_at: Date }>(
    'SELECT id, user_id, expires_at FROM refresh_tokens WHERE token = $1 OR token = $2',
    [tokenHash, token]
  );
}

export async function deleteRefreshToken(token: string): Promise<void> {
  const tokenHash = sha256Hex(token);
  await query(
    'DELETE FROM refresh_tokens WHERE token = $1 OR token = $2',
    [tokenHash, token]
  );
}

export async function deleteRefreshTokenById(id: number): Promise<void> {
  await query('DELETE FROM refresh_tokens WHERE id = $1', [id]);
}

export async function deleteAllUserRefreshTokens(userId: number): Promise<void> {
  await query('DELETE FROM refresh_tokens WHERE user_id = $1', [userId]);
}

export async function deleteExpiredRefreshTokens(): Promise<void> {
  await query('DELETE FROM refresh_tokens WHERE expires_at < NOW()');
}

export async function getUserProfileInfo(userId: number) {
  const row = await queryOne<{
    id: number;
    name: string;
    is_lecturer: boolean;
    login_id: string | null;
  }>(
    `SELECT u.id, u.name, u.is_lecturer, ul.login_id
       FROM users u
       LEFT JOIN user_login_id ul ON ul.user_id = u.id
      WHERE u.id = $1`,
    [userId],
  );
  if (!row) return null;
  return {
    userId: row.id,
    name: row.name,
    isLecturer: row.is_lecturer,
    loginId: row.login_id ?? '',
  };
}

export async function updateUserName(userId: number, newName: string) {
  const cleanName = newName.trim();
  if (!cleanName || cleanName.length < 2) {
    throw new Error('Họ và tên phải có ít nhất 2 ký tự');
  }
  if (cleanName.length > 100) {
    throw new Error('Họ và tên không được vượt quá 100 ký tự');
  }
  await query('UPDATE users SET name = $2 WHERE id = $1', [userId, cleanName]);
  return getUserProfileInfo(userId);
}

export async function changeUserPassword(
  userId: number,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  if (!currentPassword || !newPassword) {
    throw new Error('Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới');
  }
  if (newPassword.length < 6) {
    throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự');
  }
  if (currentPassword === newPassword) {
    throw new Error('Mật khẩu mới phải khác mật khẩu hiện tại');
  }

  const userRow = await queryOne<{ id: number; password: string }>(
    'SELECT id, password FROM users WHERE id = $1',
    [userId],
  );
  if (!userRow) {
    throw new Error('Không tìm thấy tài khoản người dùng');
  }

  const isMatch = await bcrypt.compare(currentPassword, userRow.password);
  if (!isMatch) {
    throw new Error('Mật khẩu hiện tại không chính xác');
  }

  const hashedNewPassword = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await withTransaction(async (client) => {
    await client.query('UPDATE users SET password = $2 WHERE id = $1', [userId, hashedNewPassword]);
    // Revoke all old refresh tokens across devices after password change
    await client.query('DELETE FROM refresh_tokens WHERE user_id = $1', [userId]);
  });
}
