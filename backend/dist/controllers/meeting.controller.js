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
exports.getMeetingsOfClass = getMeetingsOfClass;
exports.getMeetingById = getMeetingById;
exports.createMeeting = createMeeting;
exports.updateMeeting = updateMeeting;
exports.deleteMeeting = deleteMeeting;
exports.getMeetingByCode = getMeetingByCode;
const meetingService = __importStar(require("../services/meeting.service.js"));
const classService = __importStar(require("../services/class.service.js"));
const p = (v) => parseInt(Array.isArray(v) ? v[0] : v, 10);
async function getMeetingsOfClass(req, res) {
    try {
        const classId = p(req.params.classId);
        const meetings = await meetingService.getAllMeetingsOfClass(classId);
        res.json({ success: true, data: meetings });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function getMeetingById(req, res) {
    try {
        const { userId } = req.user;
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
        res.json({ success: true, data: meeting });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function createMeeting(req, res) {
    try {
        const { userId } = req.user;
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
        const meeting = await meetingService.createMeeting(classIdNum, startTime, endTime, String(name ?? '').trim(), String(description ?? ''));
        res.status(201).json({ success: true, data: meeting });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function updateMeeting(req, res) {
    try {
        const { userId } = req.user;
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
        res.json({ success: true, data: updated });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function deleteMeeting(req, res) {
    try {
        const { userId } = req.user;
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
        res.json({ success: true, message: 'Xóa buổi học thành công' });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
async function getMeetingByCode(req, res) {
    try {
        const { userId } = req.user;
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
        res.json({ success: true, data: meeting });
    }
    catch {
        res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
    }
}
//# sourceMappingURL=meeting.controller.js.map