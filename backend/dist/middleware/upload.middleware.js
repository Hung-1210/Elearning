"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.formOnly = exports.uploadFields = exports.uploadArray = exports.uploadSingle = void 0;
const multer_1 = __importDefault(require("multer"));
const node_crypto_1 = __importDefault(require("node:crypto"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const UPLOADS_DIR = path_1.default.join(process.cwd(), 'uploads');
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
if (!fs_1.default.existsSync(UPLOADS_DIR)) {
    fs_1.default.mkdirSync(UPLOADS_DIR, { recursive: true });
}
function sanitizeOriginalFilename(rawName) {
    // Decode UTF-8 from multer latin1 header encoding
    const decoded = Buffer.from(rawName || 'file', 'latin1').toString('utf8');
    // Strip any directory traversal or path separators
    const base = path_1.default.basename(decoded).replace(/[\x00-\x1f<>:"/\\|?*]+/g, '_').trim();
    const safe = base.replace(/^\.+/, '') || 'file';
    // Keep reasonable filename length
    return safe.slice(0, 180);
}
const fileFilter = (_req, file, cb) => {
    const safeName = sanitizeOriginalFilename(file.originalname);
    const ext = path_1.default.extname(safeName).toLowerCase();
    if (BLOCKED_EXTENSIONS.has(ext)) {
        cb(new Error(`Định dạng tệp "${ext}" không được phép tải lên vì lý do bảo mật.`));
        return;
    }
    cb(null, true);
};
const userStorage = multer_1.default.diskStorage({
    destination: (req, _file, cb) => {
        const userId = req.user?.userId;
        if (!userId) {
            cb(new Error('Unauthorized'), '');
            return;
        }
        const userDir = path_1.default.join(UPLOADS_DIR, String(userId));
        if (!fs_1.default.existsSync(userDir)) {
            fs_1.default.mkdirSync(userDir, { recursive: true });
        }
        cb(null, userDir);
    },
    filename: (_req, file, cb) => {
        const safeName = sanitizeOriginalFilename(file.originalname);
        file.originalname = safeName;
        const prefix = `${Date.now()}_${node_crypto_1.default.randomBytes(4).toString('hex')}`;
        // Keeps `<prefix>-<safeName>` format so UI display helper splits cleanly at first '-'
        cb(null, `${prefix}-${safeName}`);
    },
});
const uploadConfig = {
    storage: userStorage,
    fileFilter,
    limits: {
        fileSize: MAX_FILE_SIZE_BYTES,
        files: MAX_FILES_PER_REQUEST,
    },
};
exports.uploadSingle = (0, multer_1.default)(uploadConfig).single('file');
exports.uploadArray = (0, multer_1.default)(uploadConfig).array('files', MAX_FILES_PER_REQUEST);
const uploadFields = (fields) => (0, multer_1.default)(uploadConfig).fields(fields);
exports.uploadFields = uploadFields;
exports.formOnly = (0, multer_1.default)({ limits: { fields: 50, fieldSize: 2 * 1024 * 1024 } }).none();
//# sourceMappingURL=upload.middleware.js.map