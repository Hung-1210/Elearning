import { Request, Response } from 'express';
import * as classService from '../services/class.service.js';
import * as authService from '../services/auth.service.js';
import * as documentService from '../services/document.service.js';
import { ApiResponse } from '../models/types.js';
import fs from 'fs';
import xlsx from 'node-xlsx';
import Utils from '../utils/utils.js';

const p = (v: string | string[]) => parseInt(Array.isArray(v) ? v[0] : v, 10);

export async function getMyClasses(req: Request, res: Response): Promise<void> {
  try {
    const { userId, isLecturer } = req.user!;
    const classes = isLecturer
      ? await classService.getAllLecturerClasses(userId)
      : await classService.getAllStudentClasses(userId);
    res.json({ success: true, data: classes } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function getClassById(req: Request, res: Response): Promise<void> {
  try {
    const classId = p(req.params.id);
    const cls = await classService.getClassById(classId);
    if (!cls) {
      res.status(404).json({ success: false, error: 'Không tìm thấy lớp học' });
      return;
    }
    // Hide invite code from non-lecturer responses
    const data = req.user?.isLecturer ? cls : { ...cls, invite_code_students: '' };
    res.json({ success: true, data } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function createClass(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const { name } = req.body;
    if (!name?.trim()) {
      res.status(400).json({ success: false, error: 'Tên lớp không được để trống' });
      return;
    }
    const cls = await classService.createClass(userId, name.trim());
    res.status(201).json({ success: true, data: cls } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function updateClassName(req: Request, res: Response): Promise<void> {
  try {
    const classId = p(req.params.id);
    const name = String(req.body?.name ?? '').trim();
    if (!name) {
      res.status(400).json({ success: false, error: 'Tên lớp không được để trống' });
      return;
    }
    await classService.updateClassName(classId, name);
    res.json({ success: true, message: 'Cập nhật tên lớp thành công' } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function toggleInviteStatus(req: Request, res: Response): Promise<void> {
  try {
    const classId = p(req.params.id);
    const { isOpen } = req.body;
    await classService.toggleClassInviteStatus(classId, Boolean(isOpen));
    res.json({ success: true, message: 'Cập nhật trạng thái mời thành công' } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function joinClass(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const inviteCode = String(req.body?.inviteCode ?? '').trim();
    if (!inviteCode) {
      res.status(400).json({ success: false, error: 'Mã mời lớp học không hợp lệ' });
      return;
    }
    const result = await classService.joinClassWithInviteCode(userId, inviteCode);
    res.json({ success: true, data: result } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function getClassStudents(req: Request, res: Response): Promise<void> {
  try {
    const classId = p(req.params.id);
    const students = await classService.getAllStudentsOfClass(classId);
    res.json({ success: true, data: students } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function removeStudentFromClass(req: Request, res: Response): Promise<void> {
  try {
    const classId = p(req.params.id);
    const studentId = p(req.params.studentId);
    await classService.removeStudentFromClass(classId, studentId);
    res.json({ success: true, message: 'Đã xóa học viên khỏi lớp' } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function importStudents(req: Request, res: Response): Promise<void> {
  const filesObj = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
  const file = (req as any).file || filesObj?.['file']?.[0];

  try {
    const classId = p(req.params.id);
    if (!file) {
      res.status(400).json({ success: false, error: 'Vui lòng tải lên file Excel' });
      return;
    }

    const workSheets = xlsx.parse(file.path);
    const sheet = (workSheets[0]?.data || []) as (string | number)[][];
    const studentIdCache: (string | number)[] = [];
    const studentsWithPasswords: { id: string | number; name: string; password: string; note: string }[] = [];
    const promises: Promise<void>[] = [];

    for (const row of sheet.slice(1)) {
      if (!row[0] || studentIdCache.includes(row[0])) continue;
      studentIdCache.push(row[0]);

      const student = {
        id: row[0],
        name: String(row[1] ?? '').toUpperCase(),
        password: Utils.generateRandomPassword(),
        note: '',
      };

      const promise = authService
        .signupAndAddStudentToClass(student.name, String(student.id), student.password, classId)
        .catch((error: Error) => {
          const errorMessages = ['Học viên đã có mặt trong lớp', 'Đã có tài khoản, đã thêm vào lớp (dùng mật khẩu hiện tại)', 'Không phải tài khoản sinh viên, chưa thêm'];
          const idx = errorMessages.indexOf(error.message);
          if (idx >= 0) {
            student.password = '';
            student.note = errorMessages[idx];
          } else {
            throw error;
          }
        });

      promises.push(promise);
      studentsWithPasswords.push(student);
    }

    await Promise.all(promises);

    // Build Excel buffer strictly in memory — never write plaintext passwords to disk
    const buffer = xlsx.build([{
      name: 'Học viên',
      data: [
        ['Định danh', 'Tên học viên', 'Mật khẩu', 'Ghi chú'],
        ...studentsWithPasswords.map((s) => [s.id, s.name, s.password, s.note]),
      ],
      options: {},
    }]);

    const cls = await classService.getClassById(classId);
    const downloadName = `Danh sách tài khoản - ${cls?.name ?? 'class'}.xlsx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(Buffer.from(buffer));
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  } finally {
    if (file?.path) {
      await fs.promises.unlink(file.path).catch(() => { });
    }
  }
}

export async function getClassAttachFiles(req: Request, res: Response): Promise<void> {
  try {
    const classId = p(req.params.id);
    const files = await classService.getClassAttachFiles(classId);
    res.json({ success: true, data: files } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function attachFile(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const classId = p(req.params.id);
    const docId = parseInt(String(req.body?.docId ?? ''), 10);
    if (!docId || Number.isNaN(docId)) {
      res.status(400).json({ success: false, error: 'Mã tài liệu không hợp lệ' });
      return;
    }

    const ownsDoc = await documentService.checkDocFileOwnership(userId, docId);
    if (!ownsDoc) {
      res.status(403).json({ success: false, error: 'Tài liệu không thuộc kho tài liệu của bạn' });
      return;
    }

    await classService.attachFileToClass(classId, docId);
    res.json({ success: true, message: 'Đính kèm file thành công' } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function removeAttachFile(req: Request, res: Response): Promise<void> {
  try {
    const classId = p(req.params.id);
    const docId = parseInt(String(req.body?.docId ?? ''), 10);
    if (!docId || Number.isNaN(docId)) {
      res.status(400).json({ success: false, error: 'Mã tài liệu không hợp lệ' });
      return;
    }
    await classService.removeAttachFileFromClass(classId, docId);
    res.json({ success: true, message: 'Xóa file đính kèm thành công' } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}
