import React, { useState } from 'react';
import { LuEye, LuEyeOff, LuLock, LuX } from 'react-icons/lu';
import { authApi } from '../../../api';

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (changedAtIso: string) => void;
}

export function ChangePasswordModal({ open, onClose, onSuccess }: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const resetAndClose = () => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('Vui lòng điền đầy đủ tất cả các trường mật khẩu.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Mật khẩu mới phải có tối thiểu 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp với mật khẩu mới.');
      return;
    }
    if (currentPassword === newPassword) {
      setError('Mật khẩu mới phải khác mật khẩu hiện tại.');
      return;
    }

    setSaving(true);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      const nowIso = new Date().toISOString();
      // Clear sensitive strings from component state immediately
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onSuccess(nowIso);
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Không thể cập nhật mật khẩu. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={resetAndClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="stg-card-icon" style={{ width: 34, height: 34 }}>
              <LuLock size={16} />
            </div>
            <h3 className="modal-title">Đổi mật khẩu</h3>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon btn-sm"
            onClick={resetAndClose}
            aria-label="Đóng"
          >
            <LuX size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div className="stg-alert error">{error}</div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="modal-current-pw">
                Mật khẩu hiện tại
              </label>
              <div className="stg-pw-wrap">
                <input
                  id="modal-current-pw"
                  type={showCurrent ? 'text' : 'password'}
                  className="form-input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Nhập mật khẩu hiện tại..."
                  autoComplete="current-password"
                  autoFocus
                />
                <button
                  type="button"
                  className="stg-pw-eye"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showCurrent ? <LuEyeOff size={16} /> : <LuEye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="modal-new-pw">
                Mật khẩu mới (tối thiểu 6 ký tự)
              </label>
              <div className="stg-pw-wrap">
                <input
                  id="modal-new-pw"
                  type={showNew ? 'text' : 'password'}
                  className="form-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nhập mật khẩu mới..."
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="stg-pw-eye"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showNew ? <LuEyeOff size={16} /> : <LuEye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="modal-confirm-pw">
                Xác nhận mật khẩu mới
              </label>
              <div className="stg-pw-wrap">
                <input
                  id="modal-confirm-pw"
                  type={showConfirm ? 'text' : 'password'}
                  className="form-input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới..."
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="stg-pw-eye"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showConfirm ? <LuEyeOff size={16} /> : <LuEye size={16} />}
                </button>
              </div>
            </div>

            <p style={{ fontSize: 12, color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
              Sau khi đổi mật khẩu, mọi phiên đăng nhập trên thiết bị khác sẽ tự động đăng xuất để bảo vệ tài khoản.
            </p>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={resetAndClose}>
              Hủy
            </button>
            <button
              type="submit"
              id="btn-submit-change-pw"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
