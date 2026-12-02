import { LuPencil } from 'react-icons/lu';

interface SettingsProfileBannerProps {
  name: string;
  loginId: string;
  isLecturer: boolean;
  initials: string;
  onEditProfile: () => void;
}

export function SettingsProfileBanner({
  name,
  loginId,
  isLecturer,
  initials,
  onEditProfile,
}: SettingsProfileBannerProps) {
  return (
    <section className="stg-profile-banner">
      <div className="stg-profile-left">
        <div className="stg-profile-avatar">{initials}</div>
        <div className="stg-profile-identity">
          <div className="stg-profile-name">{name || '--'}</div>
          <div className="stg-profile-meta">
            <span className="stg-profile-login">{loginId || 'Đang tải...'}</span>
            <span className={`stg-role-pill ${isLecturer ? 'lecturer' : 'student'}`}>
              {isLecturer ? 'Giảng viên' : 'Sinh viên'}
            </span>
          </div>
        </div>
      </div>

      <p className="stg-profile-summary">
        Quản lý thông tin cá nhân, tùy chỉnh giao diện và các tùy chọn học tập của bạn.
      </p>

      <button
        type="button"
        id="btn-edit-profile-banner"
        className="stg-edit-profile-btn"
        onClick={onEditProfile}
      >
        <LuPencil size={14} />
        <span>Chỉnh sửa hồ sơ</span>
      </button>
    </section>
  );
}
