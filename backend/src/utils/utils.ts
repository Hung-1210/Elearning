import crypto from 'node:crypto';
import path from 'path';

export default class Utils {
  /** Cryptographically secure random password generator (crypto.randomInt + Fisher-Yates) */
  static generateRandomPassword(length = 10): string {
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    const special = '!@#$%^&';
    const all = lowercase + uppercase + numbers + special;

    const chars: string[] = [
      lowercase[crypto.randomInt(lowercase.length)],
      uppercase[crypto.randomInt(uppercase.length)],
      numbers[crypto.randomInt(numbers.length)],
      special[crypto.randomInt(special.length)],
    ];

    for (let i = 4; i < Math.max(length, 8); i++) {
      chars.push(all[crypto.randomInt(all.length)]);
    }

    // Fisher-Yates shuffle with CSPRNG
    for (let i = chars.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return chars.join('');
  }

  static formatFileName(name: string): string {
    return name.replace(/"/g, "'").replace(/[\\/:*?"<>|]/g, '-');
  }

  static getUploadsDir(): string {
    return path.join(process.cwd(), 'uploads');
  }
}
