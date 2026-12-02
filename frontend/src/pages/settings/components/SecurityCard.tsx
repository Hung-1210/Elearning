import { LuCheck, LuLock, LuShieldCheck } from 'react-icons/lu';

interface SecurityCardProps {
  lastPasswordChangedAt: string | null;
  onOpenChangePassword: () => void;
  expanded?: boolean;
}

function formatDateVi(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function SecurityCard({
  lastPasswordChangedAt,
  onOpenChangePassword,
  expanded = false,
}: SecurityCardProps) {
  const formattedDate = lastPasswordChangedAt ? formatDateVi(lastPasswordChangedAt) : null;

  return (
    <section className="stg-card stg-equal-card">
      <div className="stg-card-head">
        <div className="stg-card-head-left">
          <div className="stg-card-icon">
            <LuShieldCheck size={18} />
          </div>
          <div>
            <h3 className="stg-card-title">Bảo mật tài khoản</h3>
            <p className="stg-card-subtitle">Bảo vệ tài khoản của bạn tốt hơn</p>
          </div>
        </div>
      </div>

      <div className="stg-card-body-col" style={{ justifyContent: 'space-between', flex: 1 }}>
        <div className="stg-security-status">
          <span className="stg-security-badge">
            <LuCheck size={14} />
          </span>
          <div className="stg-security-text">
            {formattedDate
              ? `Mật khẩu của bạn đã được cập nhật vào ngày ${formattedDate}`
              : 'Tài khoản đang được bảo vệ bằng mã hóa bcrypt & xác thực JWT xoay vòng.'}
          </div>
        </div>

        {expanded && (
          <div className="stg-security-tips">
            <div className="stg-tip-row">
              <strong>Phiên đăng nhập an toàn:</strong> Refresh token được lưu dạng băm (SHA-256) và tự thu hồi trên các thiết bị khác khi đổi mật khẩu.
            </div>
            <div className="stg-tip-row">
              <strong>Khuyến nghị:</strong> Sử dụng mật khẩu có độ dài từ 8 ký tự trở lên, kết hợp chữ hoa, chữ thường và số.
            </div>
          </div>
        )}

        <button
          type="button"
          id="btn-open-change-password"
          className="stg-security-btn"
          onClick={onOpenChangePassword}
        >
          <LuLock size={15} />
          <span>Đổi mật khẩu</span>
        </button>
      </div>
    </section>
  );
}
