import { Request, Response } from 'express';
import * as documentService from '../services/document.service.js';
import { ApiResponse } from '../models/types.js';
import path from 'path';
import fs from 'fs';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const p = (v: string | string[]) => parseInt(Array.isArray(v) ? v[0] : v, 10);

function resolveSafeUploadPath(relPath: string): string | null {
  const resolved = path.resolve(UPLOADS_DIR, relPath);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
  return resolved;
}

export async function getDocCategoriesAndDocs(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const result = await documentService.getAllDocCategoriesAndDocs(userId);
    res.json({ success: true, data: result } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function createDocCategory(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const name = String(req.body?.name ?? '').trim();
    if (!name) {
      res.status(400).json({ success: false, error: 'Tên danh mục không được để trống' });
      return;
    }
    const category = await documentService.createDocCategory(userId, name);
    res.status(201).json({ success: true, data: category } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function updateDocCategoryName(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const categoryId = p(req.params.id);
    if (!categoryId || Number.isNaN(categoryId)) {
      res.status(400).json({ success: false, error: 'Mã danh mục không hợp lệ' });
      return;
    }

    const isOwner = await documentService.checkDocOwnership(userId, categoryId);
    if (!isOwner) {
      res.status(403).json({ success: false, error: 'Bạn không có quyền sửa danh mục này' });
      return;
    }

    const name = String(req.body?.name ?? '').trim();
    if (!name) {
      res.status(400).json({ success: false, error: 'Tên danh mục không được để trống' });
      return;
    }

    await documentService.updateDocCategoryName(categoryId, name);
    res.json({ success: true, message: 'Đổi tên thành công' } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function deleteDocCategory(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const categoryId = p(req.params.id);
    if (!categoryId || Number.isNaN(categoryId)) {
      res.status(400).json({ success: false, error: 'Mã danh mục không hợp lệ' });
      return;
    }

    const isOwner = await documentService.checkDocOwnership(userId, categoryId);
    if (!isOwner) {
      res.status(403).json({ success: false, error: 'Bạn không có quyền xóa danh mục này' });
      return;
    }

    const docs = await documentService.getAllDocsByCategory(categoryId);
    for (const doc of docs) {
      const safePath = resolveSafeUploadPath(doc.file_name);
      if (safePath) {
        await fs.promises.unlink(safePath).catch(() => {});
      }
    }
    await documentService.deleteDocCategory(categoryId);
    res.json({ success: true, message: 'Xóa danh mục thành công' } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function uploadDocs(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const categoryIdNum = parseInt(String(req.body?.docCategoryId ?? ''), 10);
    if (!categoryIdNum || Number.isNaN(categoryIdNum)) {
      res.status(400).json({ success: false, error: 'Mã danh mục không hợp lệ' });
      return;
    }

    const isOwner = await documentService.checkDocOwnership(userId, categoryIdNum);
    if (!isOwner) {
      // Remove any uploaded files if ownership check fails
      const files = (req.files as Express.Multer.File[]) || [];
      await Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => {})));
      res.status(403).json({ success: false, error: 'Bạn không có quyền' });
      return;
    }

    const files = (req.files as Express.Multer.File[]) || [];
    const uploaded = [];
    for (const file of files) {
      const fileName = `${userId}/${file.filename}`;
      const doc = await documentService.createDoc(fileName, categoryIdNum);
      uploaded.push(doc);
    }
    res.status(201).json({ success: true, data: uploaded } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function deleteDoc(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const docId = p(req.params.id);
    if (!docId || Number.isNaN(docId)) {
      res.status(400).json({ success: false, error: 'Mã tài liệu không hợp lệ' });
      return;
    }

    // Always read file path and owner from DB — never trust req.body.fileName
    const doc = await documentService.getDocWithOwner(docId);
    if (!doc) {
      res.status(404).json({ success: false, error: 'Không tìm thấy tài liệu' });
      return;
    }
    if (doc.lecturer_id !== userId) {
      res.status(403).json({ success: false, error: 'Bạn không có quyền xóa tài liệu này' });
      return;
    }

    await documentService.deleteDoc(docId);
    const safePath = resolveSafeUploadPath(doc.file_name);
    if (safePath) {
      await fs.promises.unlink(safePath).catch(() => {});
    }
    res.json({ success: true, message: 'Xóa tài liệu thành công' } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}

export async function getDocsByCategory(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.user!;
    const categoryId = p(req.params.id);
    if (!categoryId || Number.isNaN(categoryId)) {
      res.status(400).json({ success: false, error: 'Mã danh mục không hợp lệ' });
      return;
    }

    const isOwner = await documentService.checkDocOwnership(userId, categoryId);
    if (!isOwner) {
      res.status(403).json({ success: false, error: 'Bạn không có quyền xem danh mục này' });
      return;
    }

    const docs = await documentService.getAllDocsByCategory(categoryId);
    res.json({ success: true, data: docs } satisfies ApiResponse);
  } catch {
    res.status(500).json({ success: false, error: 'Lỗi máy chủ' });
  }
}
