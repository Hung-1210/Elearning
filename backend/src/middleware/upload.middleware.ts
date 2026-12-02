import multer, { StorageEngine } from 'multer';
import crypto from 'node:crypto';
import path from 'path';
import fs from 'fs';
import { Request } from 'express';

const UPLOADS_DIR = path.join(process.cwd(), 'uploads');
const MAX_FILE_SIZE_BYTES = Number(process.env.UPLOAD_MAX_FILE_SIZE_BYTES || 25 * 1024 * 1024); // 25MB
const MAX_FILES_PER_REQUEST = Number(process.env.UPLOAD_MAX_FILES || 10);

// Block web-executable and binary-executable extensions to prevent Stored XSS & malware hosting
const BLOCKED_EXTENSIONS = new Set([
  '.html', '.htm', '.xhtml', '.svg', '.svgz',
  '.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx',
  '.php', '.phtml', '.asp', '.aspx', '.jsp',
  '.exe', '.dll', '.msi', '.bat', '.cmd', '.com', '.scr', '.vbs', '.vbe',
  '.ps1', '.psm1', '.sh', '.bash', '.zsh', '.jar',
]);

// Ensure uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function sanitizeOriginalFilename(rawName: string): string {
  // Decode UTF-8 from multer latin1 header encoding
  const decoded = Buffer.from(rawName || 'file', 'latin1').toString('utf8');
  // Strip any directory traversal or path separators
  const base = path.basename(decoded).replace(/[\x00-\x1f<>:"/\\|?*]+/g, '_').trim();
  const safe = base.replace(/^\.+/, '') || 'file';
  // Keep reasonable filename length
  return safe.slice(0, 180);
}

const fileFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  const safeName = sanitizeOriginalFilename(file.originalname);
  const ext = path.extname(safeName).toLowerCase();
  if (BLOCKED_EXTENSIONS.has(ext)) {
    cb(new Error(`Định dạng tệp "${ext}" không được phép tải lên vì lý do bảo mật.`));
    return;
  }
  cb(null, true);
};

const userStorage: StorageEngine = multer.diskStorage({
  destination: (req: Request, _file, cb) => {
    const userId = req.user?.userId;
    if (!userId) {
      cb(new Error('Unauthorized'), '');
      return;
    }
    const userDir = path.join(UPLOADS_DIR, String(userId));
    if (!fs.existsSync(userDir)) {
      fs.mkdirSync(userDir, { recursive: true });
    }
    cb(null, userDir);
  },
  filename: (_req, file, cb) => {
    const safeName = sanitizeOriginalFilename(file.originalname);
    file.originalname = safeName;
    const prefix = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    // Keeps `<prefix>-<safeName>` format so UI display helper splits cleanly at first '-'
    cb(null, `${prefix}-${safeName}`);
  },
});

const uploadConfig: multer.Options = {
  storage: userStorage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_PER_REQUEST,
  },
};

export const uploadSingle = multer(uploadConfig).single('file');
export const uploadArray = multer(uploadConfig).array('files', MAX_FILES_PER_REQUEST);
export const uploadFields = (fields: multer.Field[]) =>
  multer(uploadConfig).fields(fields);
export const formOnly = multer({ limits: { fields: 50, fieldSize: 2 * 1024 * 1024 } }).none();
