"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_crypto_1 = __importDefault(require("node:crypto"));
const path_1 = __importDefault(require("path"));
class Utils {
    /** Cryptographically secure random password generator (crypto.randomInt + Fisher-Yates) */
    static generateRandomPassword(length = 10) {
        const lowercase = 'abcdefghijklmnopqrstuvwxyz';
        const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const numbers = '0123456789';
        const special = '!@#$%^&';
        const all = lowercase + uppercase + numbers + special;
        const chars = [
            lowercase[node_crypto_1.default.randomInt(lowercase.length)],
            uppercase[node_crypto_1.default.randomInt(uppercase.length)],
            numbers[node_crypto_1.default.randomInt(numbers.length)],
            special[node_crypto_1.default.randomInt(special.length)],
        ];
        for (let i = 4; i < Math.max(length, 8); i++) {
            chars.push(all[node_crypto_1.default.randomInt(all.length)]);
        }
        // Fisher-Yates shuffle with CSPRNG
        for (let i = chars.length - 1; i > 0; i--) {
            const j = node_crypto_1.default.randomInt(i + 1);
            [chars[i], chars[j]] = [chars[j], chars[i]];
        }
        return chars.join('');
    }
    static formatFileName(name) {
        return name.replace(/"/g, "'").replace(/[\\/:*?"<>|]/g, '-');
    }
    static getUploadsDir() {
        return path_1.default.join(process.cwd(), 'uploads');
    }
}
exports.default = Utils;
//# sourceMappingURL=utils.js.map