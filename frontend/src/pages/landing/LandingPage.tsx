import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useLayoutStore } from '../../store/layoutStore';
import './LandingPage.css';

const STRIP_HIGHLIGHTS = [
  {
    value: '6 phân hệ',
    label: 'Quản lý học tập & thi toàn diện',
    bg: '#EEF2FF',
    color: '#5B53F6',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    value: '4 góc mặt',
    label: 'Xác thực ArcFace 512 chiều',
    bg: '#EFF6FF',
    color: '#2563EB',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
        <path d="M4 8V6a2 2 0 0 1 2-2h2" />
        <path d="M4 16v2a2 2 0 0 0 2 2h2" />
        <path d="M16 4h2a2 2 0 0 1 2 2v2" />
        <path d="M16 20h2a2 2 0 0 0 2-2v-2" />
        <circle cx="9" cy="10" r="1" />
        <circle cx="15" cy="10" r="1" />
        <path d="M9.5 15a3.5 3.5 0 0 0 5 0" />
      </svg>
    ),
  },
  {
    value: 'RAG + AI',
    label: 'Hỏi đáp giáo trình có trích dẫn',
    bg: '#ECFDF5',
    color: '#059669',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        <line x1="9" y1="10" x2="15" y2="10" />
        <line x1="9" y1="14" x2="13" y2="14" />
      </svg>
    ),
  },
  {
    value: 'Realtime',
    label: 'Phòng Meet WebRTC & Giám thị AI',
    bg: '#FFF7ED',
    color: '#D97706',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
        <polygon points="23 7 16 12 23 17 23 7" />
        <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
      </svg>
    ),
  },
];

const BENTO_FEATURES = [
  {
    title: 'Quản lý lớp học',
    desc: 'Tổng quan tiến độ, buổi học WebRTC, danh sách học viên và tài liệu lớp.',
    bg: '#EEF2FF',
    color: '#5B53F6',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    ),
  },
  {
    title: 'Ngân hàng & Sinh đề AI',
    desc: 'Lưu câu hỏi theo chương, độ khó; sinh câu hỏi AI có kiểm tra chéo đáp án.',
    bg: '#E0F2FE',
    color: '#0284C7',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
        <ellipse cx="12" cy="5" rx="9" ry="3" />
        <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
        <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
      </svg>
    ),
  },
  {
    title: 'Trợ giảng AI (RAG)',
    desc: 'Lập chỉ mục giáo trình PDF/DOCX/PPTX, trả lời kèm trích dẫn trang gốc.',
    bg: '#DCFCE7',
    color: '#16A34A',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
      </svg>
    ),
  },
  {
    title: 'Điểm danh khuôn mặt',
    desc: 'Điểm danh 1 lần hoặc định kỳ ngay trong phòng Meet với ảnh bằng chứng.',
    bg: '#FFEDD5',
    color: '#EA580C',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
        <path d="M4 8V6a2 2 0 0 1 2-2h2" />
        <path d="M4 16v2a2 2 0 0 0 2 2h2" />
        <path d="M16 4h2a2 2 0 0 1 2 2v2" />
        <path d="M16 20h2a2 2 0 0 0 2-2v-2" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
  },
  {
    title: 'Chấm bài nhanh',
    desc: 'Tự động chấm câu trắc nghiệm, hỗ trợ chấm tự luận và duyệt kết quả thi.',
    bg: '#EEF2FF',
    color: '#4F46E5',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
        <path d="M9 11l3 3L22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
  },
  {
    title: 'Bảng điểm & Thống kê',
    desc: 'Theo dõi tiến độ lớp, tỷ lệ hoàn thành bài tập và xuất báo cáo CSV.',
    bg: '#F3E8FF',
    color: '#7C3AED',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
  },
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Tạo lớp & Duyệt hồ sơ',
    desc: 'Thiết lập lớp học, mời hoặc import học viên và duyệt khuôn mặt 4 góc.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="24" height="24">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    num: '02',
    title: 'Giảng dạy & Điểm danh',
    desc: 'Tổ chức buổi học WebRTC, điểm danh khuôn mặt và học cùng Trợ giảng AI.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="24" height="24">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    num: '03',
    title: 'Làm bài & Giám sát AI',
    desc: 'Xác thực khuôn mặt Pre-check và làm bài thi trực tuyến an toàn.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="24" height="24">
        <polygon points="5 3 19 12 5 21 5 3" />
      </svg>
    ),
  },
  {
    num: '04',
    title: 'Chấm điểm & Xem kết quả',
    desc: 'Tự động chấm điểm, duyệt bằng chứng vi phạm và xuất thống kê chi tiết.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="24" height="24">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
  },
];

const LECTURER_ROLES = [
  {
    title: 'Quản lý lớp & Bài tập',
    desc: 'Tạo lớp, bật/tắt mã mời, import danh sách sinh viên Excel và tải gói bài nộp.',
  },
  {
    title: 'Duyệt khuôn mặt & Điểm danh',
    desc: 'Kiểm duyệt 4 ảnh mẫu của sinh viên; mở điểm danh 1 lần hoặc định kỳ trong Meet.',
  },
  {
    title: 'Tạo đề & Sinh câu hỏi AI',
    desc: 'Sinh câu hỏi từ giáo trình theo ma trận 3×3, kiểm tra chéo đáp án và chống trùng lặp.',
  },
  {
    title: 'Giám thị trực tiếp & Chấm bài',
    desc: 'Theo dõi cảnh báo vi phạm AI theo thời gian thực, duyệt bài thi và xuất điểm CSV.',
  },
];

const STUDENT_ROLES = [
  {
    title: 'Không gian học tập tập trung',
    desc: 'Theo dõi lịch buổi học sắp tới, bài tập cần nộp và tiến độ hoàn thành từng môn.',
  },
  {
    title: 'Hồ sơ khuôn mặt 4 góc',
    desc: 'Chụp 4 góc khuôn mặt có AI kiểm tra chất lượng từng bước để dùng cho điểm danh & thi.',
  },
  {
    title: 'Trợ giảng AI (RAG)',
    desc: 'Đặt câu hỏi trực tiếp trên tài liệu lớp học, bấm vào trích dẫn [n] để đối chiếu trang gốc.',
  },
  {
    title: 'Thi trực tuyến minh bạch',
    desc: 'Xác thực Pre-check nhanh chóng, tự động lưu bài làm và xem kết quả theo quy định đề.',
  },
];

const TECH_STACK = [
  'FastAPI AI Service',
  'ArcFace 512d',
  'YOLOv8 Proctoring',
  'Hopenet Head Pose',
  'L2CS-Net Gaze',
  'Gemini LLM + RAG',
  'PostgreSQL pgvector',
  'WebRTC + Socket.IO',
  'JWT Rotation + RBAC',
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const { theme, toggleTheme } = useLayoutStore();
  const [roleTab, setRoleTab] = useState<'lecturer' | 'student'>('lecturer');

  const currentRoleCards = roleTab === 'lecturer' ? LECTURER_ROLES : STUDENT_ROLES;

  return (
    <div className="lp-root">
      {/* ── Top Navbar ── */}
      <header className="lp-nav">
        <div className="lp-container lp-nav-inner">
          <div className="lp-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <div className="lp-brand-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="20" height="20">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
            </div>
            <span className="lp-brand-name">Elearn</span>
          </div>

          <nav className="lp-nav-links" aria-label="Điều hướng chính">
            <a href="#trang-chu" className="active">Trang chủ</a>
            <a href="#tinh-nang">Tính năng</a>
            <a href="#huong-dan">Hướng dẫn</a>
            <a href="#vai-tro">Vai trò &amp; Công nghệ</a>
          </nav>

          <div className="lp-nav-actions">
            <button
              type="button"
              className="lp-theme-btn"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
              aria-label="Đổi giao diện Sáng/Tối"
            >
              {theme === 'dark' ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="17" height="17">
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="17" height="17">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>

            <button
              type="button"
              className="lp-btn-primary lp-btn-sm"
              onClick={() => navigate(isAuthenticated ? '/' : '/login')}
            >
              {isAuthenticated ? 'Vào Dashboard' : 'Đăng nhập'}
            </button>
          </div>
        </div>
      </header>

      {/* ── Hero Section ── */}
      <section id="trang-chu" className="lp-hero">
        <div className="lp-dot-grid" style={{ left: -18, top: 150 }} aria-hidden="true" />
        <div className="lp-dot-grid" style={{ right: -12, bottom: 24 }} aria-hidden="true" />

        <div className="lp-container lp-hero-grid">
          {/* Left Copy */}
          <div>
            <div className="lp-pill-badge">
              Nền tảng học tập trực tuyến tích hợp AI
            </div>

            <h1 className="lp-hero-title">
              Dạy học, Điểm danh &amp; Thi trực tuyến{' '}
              <span className="accent">minh bạch và thông minh</span>
            </h1>

            <p className="lp-hero-desc">
              Elearn mang đến không gian học tập toàn diện với phòng học WebRTC, điểm danh
              khuôn mặt tự động, thi trực tuyến có giám sát AI và Trợ giảng AI tra cứu trực
              tiếp từ giáo trình môn học.
            </p>

            <div className="lp-hero-cta">
              <button
                type="button"
                className="lp-btn-primary"
                onClick={() => navigate(isAuthenticated ? '/' : '/login')}
              >
                {isAuthenticated ? 'Vào Dashboard ngay' : 'Đăng nhập hệ thống'}
                <span>→</span>
              </button>

              {!isAuthenticated ? (
                <button
                  type="button"
                  className="lp-btn-secondary"
                  onClick={() => navigate('/login?tab=signup')}
                >
                  Đăng ký Giảng viên (Mã mời)
                </button>
              ) : (
                <a href="#tinh-nang" className="lp-btn-secondary">
                  Khám phá tính năng ↓
                </a>
              )}
            </div>

            <div className="lp-hero-checks">
              <span className="lp-hero-check">
                <span className="lp-check-circle">✓</span>
                Quản lý lớp học dễ dàng
              </span>
              <span className="lp-hero-check">
                <span className="lp-check-circle">✓</span>
                Thi trực tuyến an toàn
              </span>
              <span className="lp-hero-check">
                <span className="lp-check-circle">✓</span>
                Trợ giảng AI có trích dẫn
              </span>
            </div>
          </div>

          {/* Right 3D Laptop Visual Showcase */}
          <div className="lp-laptop-stage" aria-label="Minh họa giao diện Elearn">
            {/* Floating Card 1: Top Right AI Assistant */}
            <div className="lp-float-card lp-float-top">
              <div className="lp-float-icon" style={{ background: 'linear-gradient(135deg, #EEF2FF, #E0E7FF)', color: '#5B53F6' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <rect x="3" y="8" width="18" height="11" rx="3" />
                  <path d="M12 4v4" />
                  <circle cx="9" cy="13.5" r="1.2" fill="currentColor" />
                  <circle cx="15" cy="13.5" r="1.2" fill="currentColor" />
                </svg>
              </div>
              <div>
                <div className="lp-float-title">Trợ giảng AI (RAG)</div>
                <div className="lp-float-sub">Hỏi đáp giáo trình 24/7</div>
              </div>
            </div>

            {/* Laptop Body */}
            <div className="lp-laptop-frame">
              <div className="lp-laptop-bezel">
                <div className="lp-laptop-camera" />
                <div className="lp-laptop-screen">
                  {/* Mini Sidebar */}
                  <div className="lp-screen-sidebar">
                    <div className="lp-screen-logo">
                      <span
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 4,
                          background: '#6366F1',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 8,
                        }}
                      >
                        E
                      </span>
                      <span>Elearn</span>
                    </div>
                    <div className="lp-screen-nav-item active">Tổng quan</div>
                    <div className="lp-screen-nav-item">Bài tập</div>
                    <div className="lp-screen-nav-item">Buổi học</div>
                    <div className="lp-screen-nav-item">Khuôn mặt</div>
                    <div className="lp-screen-nav-item">Đề thi AI</div>
                  </div>

                  {/* Mini Dashboard */}
                  <div className="lp-screen-main">
                    <div className="lp-screen-title">Tổng quan hệ thống</div>
                    <div className="lp-screen-kpis">
                      <div className="lp-screen-kpi">
                        <div className="lp-screen-kpi-val" style={{ color: '#5B53F6' }}>6</div>
                        <div className="lp-screen-kpi-lbl">Lớp học</div>
                      </div>
                      <div className="lp-screen-kpi">
                        <div className="lp-screen-kpi-val" style={{ color: '#059669' }}>120</div>
                        <div className="lp-screen-kpi-lbl">Học viên</div>
                      </div>
                      <div className="lp-screen-kpi">
                        <div className="lp-screen-kpi-val" style={{ color: '#D97706' }}>18</div>
                        <div className="lp-screen-kpi-lbl">Bài tập</div>
                      </div>
                      <div className="lp-screen-kpi">
                        <div className="lp-screen-kpi-val" style={{ color: '#2563EB' }}>94%</div>
                        <div className="lp-screen-kpi-lbl">Điểm danh</div>
                      </div>
                    </div>

                    <div style={{ fontSize: 9.5, fontWeight: 700, color: '#475569' }}>Lớp học của tôi</div>
                    <div className="lp-screen-classes">
                      <div className="lp-screen-cls" style={{ background: 'linear-gradient(135deg, #38BDF8, #6366F1)' }}>
                        <div className="lp-screen-cls-name">Lập trình mạng</div>
                        <div className="lp-screen-cls-sub">WebRTC · AI Exam</div>
                      </div>
                      <div className="lp-screen-cls" style={{ background: 'linear-gradient(135deg, #FB923C, #F59E0B)' }}>
                        <div className="lp-screen-cls-name">Cơ sở dữ liệu</div>
                        <div className="lp-screen-cls-sub">RAG · Ngân hàng đề</div>
                      </div>
                      <div className="lp-screen-cls" style={{ background: 'linear-gradient(135deg, #818CF8, #7C3AED)' }}>
                        <div className="lp-screen-cls-name">Trí tuệ nhân tạo</div>
                        <div className="lp-screen-cls-sub">Điểm danh 4 góc</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="lp-laptop-base">
                <div className="lp-laptop-notch" />
              </div>
            </div>

            {/* Floating Card 2: Bottom Right Secure Exam */}
            <div className="lp-float-card lp-float-bottom">
              <div className="lp-float-icon" style={{ background: '#ECFDF5', color: '#059669' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="20" height="20">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <polyline points="9 12 11 14 15 10" />
                </svg>
              </div>
              <div>
                <div className="lp-float-title">Thi trực tuyến an toàn</div>
                <div className="lp-float-sub">Giám sát AI thời gian thực</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Floating 4-Highlight White Strip ── */}
      <div className="lp-container lp-strip-wrap">
        <div className="lp-strip">
          {STRIP_HIGHLIGHTS.map((item) => (
            <div key={item.value} className="lp-strip-item">
              <div className="lp-strip-icon" style={{ background: item.bg, color: item.color }}>
                {item.icon}
              </div>
              <div>
                <div className="lp-strip-val">{item.value}</div>
                <div className="lp-strip-lbl">{item.label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Bento Features Section (6 cards left + 1 tall AI spotlight right) ── */}
      <section id="tinh-nang" className="lp-section">
        <div className="lp-container">
          <div className="lp-section-head">
            <span className="lp-section-pill">Tính năng nổi bật</span>
            <h2 className="lp-section-title">Mọi thứ cho một lớp học, kể cả bài thi</h2>
            <p className="lp-section-sub">
              Không phải chuyển qua lại giữa nhiều công cụ. Đầy đủ tính năng giảng dạy,
              điểm danh, khảo thí và trợ lý AI trong một nền tảng duy nhất.
            </p>
          </div>

          <div className="lp-bento-wrap">
            {/* Left 3x2 Grid */}
            <div className="lp-bento-left">
              {BENTO_FEATURES.map((f) => (
                <article key={f.title} className="lp-mini-card">
                  <div className="lp-mini-icon" style={{ background: f.bg, color: f.color }}>
                    {f.icon}
                  </div>
                  <h3>{f.title}</h3>
                  <p>{f.desc}</p>
                  <span className="lp-mini-arrow" aria-hidden="true">→</span>
                </article>
              ))}
            </div>

            {/* Right Tall AI Proctoring Spotlight Card */}
            <aside className="lp-bento-spotlight">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="lp-spotlight-head">
                  <div className="lp-spotlight-shield">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="22" height="22">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <polyline points="9 12 11 14 15 10" />
                    </svg>
                  </div>
                  <h3>Giám sát bằng AI, do giảng viên quyết định</h3>
                </div>

                <p className="lp-spotlight-desc">
                  Công nghệ thị giác máy tính hỗ trợ giám sát phòng thi thông minh, cung cấp
                  đầy đủ bằng chứng để giảng viên rà soát công bằng và minh bạch:
                </p>

                <div className="lp-spotlight-list">
                  <div className="lp-spotlight-item">
                    <span className="lp-spotlight-check">✓</span>
                    <span>Nhận diện khuôn mặt 512d, theo dõi góc đầu &amp; ánh mắt</span>
                  </div>
                  <div className="lp-spotlight-item">
                    <span className="lp-spotlight-check">✓</span>
                    <span>Phát hiện điện thoại, nhiều người &amp; hành vi chuyển tab</span>
                  </div>
                  <div className="lp-spotlight-item">
                    <span className="lp-spotlight-check">✓</span>
                    <span>Báo cáo timeline vi phạm chi tiết kèm ảnh chụp bằng chứng</span>
                  </div>
                </div>
              </div>

              {/* Mini Live AI Status Visual inside Spotlight */}
              <div className="lp-spotlight-preview">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
                  <strong style={{ color: 'var(--color-text-primary)' }}>Trạng thái phiên giám sát AI</strong>
                  <span className="badge badge-success">Hoạt động ổn định</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, fontSize: 11.5 }}>
                  <div style={{ padding: '6px 8px', borderRadius: 8, background: 'var(--color-bg)' }}>
                    <div style={{ color: 'var(--color-text-muted)', fontSize: 10 }}>Danh tính</div>
                    <strong style={{ color: '#059669' }}>Khớp 94%</strong>
                  </div>
                  <div style={{ padding: '6px 8px', borderRadius: 8, background: 'var(--color-bg)' }}>
                    <div style={{ color: 'var(--color-text-muted)', fontSize: 10 }}>Góc đầu</div>
                    <strong style={{ color: 'var(--color-text-primary)' }}>Chính diện</strong>
                  </div>
                  <div style={{ padding: '6px 8px', borderRadius: 8, background: 'var(--color-bg)' }}>
                    <div style={{ color: 'var(--color-text-muted)', fontSize: 10 }}>Vật thể</div>
                    <strong style={{ color: '#059669' }}>An toàn</strong>
                  </div>
                </div>
              </div>

              <div>
                <a href="#huong-dan" className="lp-btn-primary lp-btn-sm">
                  Xem quy trình sử dụng →
                </a>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* ── 4-Step Workflow Section ── */}
      <section id="huong-dan" className="lp-section lp-steps-section">
        <div className="lp-dot-grid" style={{ left: -12, bottom: 20 }} aria-hidden="true" />
        <div className="lp-dot-grid" style={{ right: -12, top: 28 }} aria-hidden="true" />

        <div className="lp-container">
          <div className="lp-section-head">
            <span className="lp-section-pill">Hướng dẫn sử dụng</span>
            <h2 className="lp-section-title">Từ mở lớp đến tổ chức thi trong 4 bước</h2>
            <p className="lp-section-sub">
              Luồng làm việc khép kín, nhanh chóng và dễ dàng triển khai cho từng học phần.
            </p>
          </div>

          <div className="lp-steps-row">
            {WORKFLOW_STEPS.map((s, idx) => (
              <div key={s.num} style={{ display: 'contents' }}>
                <div className="lp-step-card">
                  <span className="lp-step-badge">{s.num}</span>
                  <div className="lp-step-icon">{s.icon}</div>
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </div>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <span className="lp-step-connector" aria-hidden="true">→</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Roles & Technology Section ── */}
      <section id="vai-tro" className="lp-section">
        <div className="lp-container">
          <div className="lp-section-head" style={{ marginBottom: 26 }}>
            <span className="lp-section-pill">Vai trò &amp; Kiến trúc AI</span>
            <h2 className="lp-section-title">Phân quyền rõ ràng cho Giảng viên &amp; Sinh viên</h2>
            <p className="lp-section-sub">
              Mỗi vai trò sở hữu giao diện điều hướng theo ngữ cảnh riêng biệt và bảo mật theo từng lớp học.
            </p>
          </div>

          <div style={{ textAlign: 'center' }}>
            <div className="lp-role-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={roleTab === 'lecturer'}
                className={`lp-role-tab ${roleTab === 'lecturer' ? 'active' : ''}`}
                onClick={() => setRoleTab('lecturer')}
              >
                Dành cho Giảng viên
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={roleTab === 'student'}
                className={`lp-role-tab ${roleTab === 'student' ? 'active' : ''}`}
                onClick={() => setRoleTab('student')}
              >
                Dành cho Sinh viên
              </button>
            </div>
          </div>

          <div className="lp-role-grid">
            {currentRoleCards.map((card) => (
              <div key={card.title} className="lp-role-card">
                <h4>{card.title}</h4>
                <p>{card.desc}</p>
              </div>
            ))}
          </div>

          <div className="lp-tech-pills" aria-label="Công nghệ cốt lõi của hệ thống">
            {TECH_STACK.map((tech) => (
              <span key={tech} className="lp-tech-pill">
                {tech}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Bottom Gradient Banner CTA ── */}
      <section className="lp-section" style={{ paddingTop: 12, paddingBottom: 56 }}>
        <div className="lp-container">
          <div className="lp-cta-banner">
            <div className="lp-cta-left">
              {/* 3D-style Graduation Cap on Books SVG */}
              <div className="lp-cta-art" aria-hidden="true">
                <svg width="108" height="84" viewBox="0 0 108 84" fill="none">
                  <rect x="14" y="54" width="76" height="16" rx="5" fill="#C7D2FE" />
                  <rect x="18" y="44" width="68" height="14" rx="4" fill="#818CF8" />
                  <path d="M54 8L12 25L54 42L96 25L54 8Z" fill="#1E1B4B" />
                  <path d="M28 32V46C28 50.5 39.6 54 54 54C68.4 54 80 50.5 80 46V32L54 42L28 32Z" fill="#312E81" />
                  <line x1="88" y1="28" x2="88" y2="50" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
                  <circle cx="88" cy="53" r="4" fill="#FBBF24" />
                </svg>
              </div>
              <div>
                <h2 className="lp-cta-title">Sẵn sàng bắt đầu hành trình học tập cùng Elearn?</h2>
                <p className="lp-cta-desc">
                  Đăng nhập bằng tài khoản Sinh viên/Giảng viên để vào lớp học, hoặc đăng ký tài khoản
                  Giảng viên mới bằng mã mời được cấp.
                </p>
              </div>
            </div>

            <div className="lp-cta-actions">
              <button
                type="button"
                className="lp-btn-white"
                onClick={() => navigate(isAuthenticated ? '/' : '/login')}
              >
                {isAuthenticated ? 'Vào Dashboard' : 'Đăng nhập ngay'}
                <span>→</span>
              </button>
              {!isAuthenticated && (
                <button
                  type="button"
                  className="lp-btn-glass"
                  onClick={() => navigate('/login?tab=signup')}
                >
                  Đăng ký GV
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── Clean Academic Footer ── */}
      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="lp-brand-icon" style={{ width: 34, height: 34, borderRadius: 10 }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="18" height="18">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--color-text-primary)' }}>Elearn</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                Học tập thông minh – Kiến tạo tương lai
              </div>
            </div>
          </div>

          <div className="lp-footer-links">
            <a href="#tinh-nang">Tính năng</a>
            <a href="#huong-dan">Hướng dẫn</a>
            <a href="#vai-tro">Vai trò &amp; AI</a>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="lp-btn-secondary lp-btn-sm"
              onClick={() => navigate(isAuthenticated ? '/' : '/login')}
            >
              {isAuthenticated ? 'Dashboard' : 'Đăng nhập'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
