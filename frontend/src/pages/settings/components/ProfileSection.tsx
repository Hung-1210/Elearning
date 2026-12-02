import React, { useEffect, useState } from 'react';
import { LuLock, LuUser } from 'react-icons/lu';
import { authApi } from '../../../api';
import { useAuthStore } from '../../../store/authStore';

interface ProfileSectionProps {
  name: string;
  loginId: string;
  isLecturer: boolean;
  initials: string;
  onProfileUpdated: (newName: string) => void;
}

export function ProfileSection({
  name,
  loginId,
  isLecturer,
  initials,
  onProfileUpdated,
}: ProfileSectionProps) {
  const { user, accessToken, setAuth } = useAuthStore();
  const [editName, setEditName] = useState(name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setEditName(name);
  }, [name]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmed = editName.trim();
    if (trimmed.length < 2) {
      setError('Họ và tên phải có ít nhất 2 ký tự.');
      return;
    }

    setSaving(true);
    try {
      const res = await authApi.updateProfile(trimmed);
      const updatedUser = res.data.data?.user;
      if (updatedUser && accessToken) {
        setAuth(updatedUser, accessToken);
      } else if (user && accessToken) {
        setAuth({ ...user, name: trimmed }, accessToken);
      }
      onProfileUpdated(trimmed);
      setSuccess(res.data.message || 'Cập nhật hồ sơ cá nhân thành công!');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Không thể cập nhật hồ sơ. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="stg-card">
      <div className="stg-card-head">
        <div className="stg-card-head-left">
          <div className="stg-card-icon">
            <LuUser size={19} />
          </div>
          <div>
            <h2 className="stg-card-title">Hồ sơ cá nhân</h2>
            <p className="stg-card-subtitle">Xem và cập nhật thông tin hiển thị tài khoản của bạn</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="stg-profile-form">
        <div className="stg-profile-form-avatar-row">
          <div className="stg-profile-avatar lg">{initials}</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--color-text-primary)' }}>
              {name || '--'}
            </div>
            <div style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 2 }}>
              Ảnh đại diện chữ viết tắt tự động đồng bộ theo Họ và tên của bạn.
            </div>
          </div>
        </div>

        {error && <div className="stg-alert error">{error}</div>}
        {success && <div className="stg-alert success">{success}</div>}

        <div className="stg-form-grid">
          <div className="form-group">
            <label className="form-label" htmlFor="profile-name">
              Họ và tên
            </label>
            <input
              id="profile-name"
              type="text"
              className="form-input"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Nhập họ và tên của bạn..."
              maxLength={100}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="profile-login-id">
              Tên đăng nhập
            </label>
            <div className="stg-readonly-wrap">
              <input
                id="profile-login-id"
                type="text"
                className="form-input"
                value={loginId || '--'}
                disabled
              />
              <LuLock size={14} className="stg-readonly-icon" />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="profile-role">
              Vai trò tài khoản (chỉ đọc)
            </label>
            <div className="stg-readonly-wrap">
              <input
                id="profile-role"
                type="text"
                className="form-input"
                value={isLecturer ? 'Giảng viên' : 'Sinh viên'}
                disabled
              />
              <LuLock size={14} className="stg-readonly-icon" />
            </div>
            <span className="stg-field-hint">
              Vai trò được phân quyền bởi hệ thống và không thể tự thay đổi.
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 8 }}>
          <button
            type="submit"
            id="btn-save-profile"
            className="btn btn-primary"
            disabled={saving || editName.trim() === name.trim()}
          >
            {saving ? 'Đang lưu...' : 'Lưu thông tin hồ sơ'}
          </button>
        </div>
      </form>
    </section>
  );
}
