import { Request, Response } from 'express';
import * as meetingService from '../services/meeting.service.js';
import * as classService from '../services/class.service.js';
import { ApiResponse } from '../models/types.js';

const p = (v: string | string[]) => parseInt(Array.isArray(v) ? v[0] : v, 10);

export async function getMeetingsOfClass(req: Request, res: Response): Promise<void> {
  try {
    const classId = p(req.params.classId);
    const meetings = await meetingService.getAllMeetingsOfClass(classId);
    res.json({ success: true, data: meetings } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function getMeetingById(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const meetingId = p(req.params.id);
    const meeting = await meetingService.getMeetingById(meetingId);
    if (!meeting) {
      res.status(404).json({ success: false, error: 'Không tìm thấy buổi học' });
      return;
    }

    const canAccess = await classService.checkUserAccessToClass(userId, meeting.class_id);
    if (!canAccess) {
      res.status(403).json({ success: false, error: 'Bạn không thuộc lớp học của buổi học này' });
      return;
    }

    res.json({ success: true, data: meeting } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function createMeeting(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const { classId, name, description, startTime, endTime } = req.body;
    const classIdNum = parseInt(String(classId ?? ''), 10);
    if (!classIdNum || Number.isNaN(classIdNum)) {
      res.status(400).json({ success: false, error: 'Mã lớp học không hợp lệ' });
      return;
    }

    const ownsClass = await classService.checkLecturerOwnsClass(userId, classIdNum);
    if (!ownsClass) {
      res.status(403).json({ success: false, error: 'Bạn không có quyền tạo buổi học cho lớp này' });
      return;
    }

    const meeting = await meetingService.createMeeting(
      classIdNum, startTime, endTime, String(name ?? '').trim(), String(description ?? '')
    );
    res.status(201).json({ success: true, data: meeting } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function updateMeeting(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const meetingId = p(req.params.id);
    const existing = await meetingService.getMeetingById(meetingId);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Không tìm thấy buổi học' });
      return;
    }

    const ownsClass = await classService.checkLecturerOwnsClass(userId, existing.class_id);
    if (!ownsClass) {
      res.status(403).json({ success: false, error: 'Bạn không có quyền chỉnh sửa buổi học này' });
      return;
    }

    const { name, description, startTime, endTime } = req.body;
    await meetingService.updateMeeting(meetingId, startTime, endTime, String(name ?? '').trim(), String(description ?? ''));
    const updated = await meetingService.getMeetingById(meetingId);
    res.json({ success: true, data: updated } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function deleteMeeting(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const meetingId = p(req.params.id);
    const existing = await meetingService.getMeetingById(meetingId);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Không tìm thấy buổi học' });
      return;
    }

    const ownsClass = await classService.checkLecturerOwnsClass(userId, existing.class_id);
    if (!ownsClass) {
      res.status(403).json({ success: false, error: 'Bạn không có quyền xóa buổi học này' });
      return;
    }

    await meetingService.deleteMeeting(meetingId);
    res.json({ success: true, message: 'Xóa buổi học thành công' } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function getMeetingByCode(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const code = Array.isArray(req.params.code) ? req.params.code[0] : req.params.code;
    const meeting = await meetingService.getMeetingByCode(code);
    if (!meeting) {
      res.status(404).json({ success: false, error: 'Không tìm thấy phòng học' });
      return;
    }

    const canAccess = await classService.checkUserAccessToClass(userId, meeting.class_id);
    if (!canAccess) {
      res.status(403).json({ success: false, error: 'Bạn không thuộc lớp học của phòng học này' });
      return;
    }

    res.json({ success: true, data: meeting } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}
