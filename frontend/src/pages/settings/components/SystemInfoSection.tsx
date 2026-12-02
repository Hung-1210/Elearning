import { LuInfo, LuShield, LuMail, LuFileText } from 'react-icons/lu';

export function SystemInfoSection() {
  return (
    <section className="stg-card">
      <div className="stg-card-head">
        <div className="stg-card-head-left">
          <div className="stg-card-icon">
            <LuInfo size={19} />
          </div>
          <div>
            <h2 className="stg-card-title">Thông tin hệ thống</h2>
            <p className="stg-card-subtitle">Tổng quan phiên bản, bản quyền và chính sách sử dụng nền tảng</p>
          </div>
        </div>
      </div>

      <div className="stg-system-grid">
        <div className="stg-system-item">
          <div className="stg-system-label">Tên hệ thống</div>
          <div className="stg-system-value">Elearn — Nền tảng Học tập &amp; Khảo thí Tích hợp AI</div>
        </div>
        <div className="stg-system-item">
          <div className="stg-system-label">Phiên bản ứng dụng</div>
          <div className="stg-system-value">v2.0.0 (AI Proctoring + RAG Edition)</div>
        </div>
        <div className="stg-system-item">
          <div className="stg-system-label">Thông tin bản quyền</div>
          <div className="stg-system-value">© 2026 Elearn Graduation Project. Bảo lưu mọi quyền.</div>
        </div>
        <div className="stg-system-item">
          <div className="stg-system-label">Liên hệ &amp; Hỗ trợ kỹ thuật</div>
          <div className="stg-system-value" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <LuMail size={14} style={{ color: 'var(--color-primary)' }} />
            <span>support@elearn.edu.vn</span>
          </div>
        </div>
      </div>

      <div className="stg-policy-boxes">
        <div className="stg-policy-card">
          <div className="stg-policy-title">
            <LuShield size={16} style={{ color: 'var(--color-primary)' }} />
            <span>Chính sách bảo mật &amp; Dữ liệu sinh trắc học</span>
          </div>
          <p>
            Ảnh hồ sơ khuôn mặt 4 góc và ảnh bằng chứng điểm danh/giám sát thi được lưu trữ trong phân vùng riêng tư có xác thực quyền truy cập theo từng lớp học. Sinh viên có quyền xem và xóa hồ sơ khuôn mặt của mình bất kỳ lúc nào.
          </p>
        </div>

        <div className="stg-policy-card">
          <div className="stg-policy-title">
            <LuFileText size={16} style={{ color: 'var(--color-primary)' }} />
            <span>Điều khoản sử dụng</span>
          </div>
          <p>
            Hệ thống phục vụ mục đích giảng dạy, học tập và kiểm tra trực tuyến. Tài khoản Giảng viên chỉ được khởi tạo bằng mã mời hợp lệ; Trợ giảng AI (RAG) tự động tạm khóa đối với sinh viên trong thời gian làm bài thi để đảm bảo công bằng.
          </p>
        </div>
      </div>
    </section>
  );
}
