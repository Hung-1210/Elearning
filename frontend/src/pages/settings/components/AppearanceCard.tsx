import { useEffect, useState } from 'react';
import {
  LuCheck,
  LuLayoutGrid,
  LuMonitor,
  LuMoon,
  LuPalette,
  LuRotateCcw,
  LuScanFace,
  LuSettings,
  LuSun,
  LuFileText,
} from 'react-icons/lu';
import {
  DEFAULT_USER_PREFERENCES,
  PRIMARY_COLOR_PRESETS,
  SIDEBAR_COLOR_PRESETS,
  getContrastTextColor,
  isValidHexColor,
  normalizeHex,
  resolveEffectiveTheme,
  type DensityMode,
  type RadiusMode,
  type ThemeMode,
} from '../settingsConfig';

interface AppearanceCardProps {
  theme: ThemeMode;
  primaryColor: string;
  sidebarBg: string;
  density: DensityMode;
  radius: RadiusMode;
  isLecturer: boolean;
  hasUnsavedChanges: boolean;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangePrimaryColor: (hex: string) => void;
  onChangeSidebarBg: (hex: string) => void;
  onSaveClick: () => void;
}

const RADIUS_PREVIEW_PX: Record<RadiusMode, number> = {
  sm: 5,
  md: 10,
  lg: 15,
};

export function AppearanceCard({
  theme,
  primaryColor,
  sidebarBg,
  density,
  radius,
  isLecturer,
  hasUnsavedChanges,
  onChangeTheme,
  onChangePrimaryColor,
  onChangeSidebarBg,
  onSaveClick,
}: AppearanceCardProps) {
  const [hexInput, setHexInput] = useState(primaryColor);

  useEffect(() => {
    setHexInput(primaryColor.toUpperCase());
  }, [primaryColor]);

  const effectiveTheme = resolveEffectiveTheme(theme);
  const previewDark = effectiveTheme === 'dark';
  const contrastText = getContrastTextColor(primaryColor);
  const previewRadius = RADIUS_PREVIEW_PX[radius];

  const handleHexInputChange = (val: string) => {
    const cleaned = val.toUpperCase();
    setHexInput(cleaned);
    const candidate = cleaned.startsWith('#') ? cleaned : `#${cleaned}`;
    if (isValidHexColor(candidate)) {
      onChangePrimaryColor(candidate);
    }
  };

  const handleHexInputBlur = () => {
    setHexInput(normalizeHex(hexInput, primaryColor));
  };

  const isCustomSidebar = !SIDEBAR_COLOR_PRESETS.some(
    (s) => s.hex.toUpperCase() === sidebarBg.toUpperCase(),
  );

  return (
    <section className="stg-card">
      <div className="stg-card-head">
        <div className="stg-card-head-left">
          <div className="stg-card-icon">
            <LuPalette size={19} />
          </div>
          <div>
            <h2 className="stg-card-title">Giao diện &amp; cá nhân hóa</h2>
            <p className="stg-card-subtitle">Tùy chỉnh giao diện theo sở thích của bạn</p>
          </div>
        </div>
      </div>

      <div className="stg-appearance-grid">
        {/* Left Controls */}
        <div className="stg-appearance-controls">
          {/* 4.1 Theme Mode */}
          <div>
            <div className="stg-label">Chế độ giao diện</div>
            <div className="stg-theme-cards">
              {/* Light */}
              <button
                type="button"
                id="btn-theme-light"
                className={`stg-theme-card ${theme === 'light' ? 'active' : ''}`}
                onClick={() => onChangeTheme('light')}
              >
                <div className="stg-theme-thumb light">
                  <div className="stg-thumb-side" style={{ background: sidebarBg }} />
                  <div className="stg-thumb-body">
                    <div className="stg-thumb-bar w-60" />
                    <div className="stg-thumb-bar w-90" />
                    <div className="stg-thumb-bar w-75" />
                  </div>
                  {theme === 'light' && (
                    <span className="stg-theme-check">
                      <LuCheck size={11} />
                    </span>
                  )}
                </div>
                <div className="stg-theme-card-label">
                  <LuSun size={14} style={{ color: '#F59E0B' }} />
                  <span>Giao diện Sáng</span>
                </div>
              </button>

              {/* Dark */}
              <button
                type="button"
                id="btn-theme-dark"
                className={`stg-theme-card ${theme === 'dark' ? 'active' : ''}`}
                onClick={() => onChangeTheme('dark')}
              >
                <div className="stg-theme-thumb dark">
                  <div className="stg-thumb-side" style={{ background: '#0B1120' }} />
                  <div className="stg-thumb-body">
                    <div className="stg-thumb-bar w-60" />
                    <div className="stg-thumb-bar w-90" />
                    <div className="stg-thumb-bar w-75" />
                  </div>
                  {theme === 'dark' && (
                    <span className="stg-theme-check">
                      <LuCheck size={11} />
                    </span>
                  )}
                </div>
                <div className="stg-theme-card-label">
                  <LuMoon size={14} style={{ color: '#6366F1' }} />
                  <span>Giao diện Tối</span>
                </div>
              </button>

              {/* System */}
              <button
                type="button"
                id="btn-theme-system"
                className={`stg-theme-card ${theme === 'system' ? 'active' : ''}`}
                onClick={() => onChangeTheme('system')}
              >
                <div className="stg-theme-thumb system">
                  <div className="stg-thumb-half-light">
                    <div className="stg-thumb-bar w-80" />
                    <div className="stg-thumb-bar w-60" />
                  </div>
                  <div className="stg-thumb-half-dark">
                    <div className="stg-thumb-bar w-80" />
                    <div className="stg-thumb-bar w-60" />
                  </div>
                  {theme === 'system' && (
                    <span className="stg-theme-check">
                      <LuCheck size={11} />
                    </span>
                  )}
                </div>
                <div className="stg-theme-card-label">
                  <LuMonitor size={14} style={{ color: 'var(--color-primary)' }} />
                  <span>Theo hệ thống</span>
                </div>
              </button>
            </div>
          </div>

          {/* 4.2 + 4.3 Primary Color Presets & Custom Color */}
          <div className="stg-color-row">
            <div>
              <div className="stg-label">Màu chủ đạo</div>
              <div className="stg-swatches">
                {PRIMARY_COLOR_PRESETS.map((preset) => {
                  const isActive = preset.hex.toUpperCase() === primaryColor.toUpperCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`stg-swatch ${isActive ? 'active' : ''}`}
                      style={{ background: preset.hex }}
                      onClick={() => onChangePrimaryColor(preset.hex)}
                      title={`${preset.name} (${preset.hex})`}
                      aria-label={`Chọn màu chủ đạo ${preset.name}`}
                    >
                      {isActive && <LuCheck size={13} color={getContrastTextColor(preset.hex)} />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="stg-label">Màu tùy chỉnh</div>
              <div className="stg-custom-color-box">
                <label className="stg-color-picker-wrap" title="Mở bảng chọn màu">
                  <input
                    type="color"
                    value={normalizeHex(primaryColor)}
                    onChange={(e) => onChangePrimaryColor(e.target.value.toUpperCase())}
                    aria-label="Chọn mã màu tùy chỉnh"
                  />
                  <span className="stg-color-dot" style={{ background: primaryColor }} />
                </label>
                <input
                  type="text"
                  className="stg-hex-input"
                  value={hexInput}
                  maxLength={7}
                  onChange={(e) => handleHexInputChange(e.target.value)}
                  onBlur={handleHexInputBlur}
                  placeholder="#5145E5"
                  aria-label="Nhập mã màu HEX"
                />
                <button
                  type="button"
                  className="stg-reset-inline-btn"
                  onClick={() => onChangePrimaryColor(DEFAULT_USER_PREFERENCES.primaryColor)}
                  title="Đặt lại màu chủ đạo mặc định"
                >
                  <LuRotateCcw size={13} />
                  <span>Đặt lại</span>
                </button>
              </div>
            </div>
          </div>

          {/* 4.4 Sidebar Color */}
          <div>
            <div className="stg-label">Màu thanh bên</div>
            <div className="stg-sidebar-presets">
              {SIDEBAR_COLOR_PRESETS.map((preset) => {
                const isActive = preset.hex.toUpperCase() === sidebarBg.toUpperCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`stg-sidebar-chip ${isActive ? 'active' : ''}`}
                    onClick={() => onChangeSidebarBg(preset.hex)}
                  >
                    <span className="stg-sidebar-chip-dot" style={{ background: preset.hex }} />
                    <span>{preset.name}</span>
                  </button>
                );
              })}

              <label
                className={`stg-sidebar-chip ${isCustomSidebar ? 'active' : ''}`}
                title="Chọn màu thanh bên tùy chỉnh"
                style={{ cursor: 'pointer' }}
              >
                <input
                  type="color"
                  value={normalizeHex(sidebarBg, '#1E1B4B')}
                  onChange={(e) => onChangeSidebarBg(e.target.value.toUpperCase())}
                  style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
                />
                <span className="stg-sidebar-chip-dot" style={{ background: sidebarBg }} />
                <span>Tùy chỉnh</span>
              </label>
            </div>
          </div>
        </div>

        {/* 4.5 Right Live Mini Preview */}
        <div className="stg-preview-panel">
          <div className="stg-preview-header">
            <span className="stg-label" style={{ marginBottom: 0 }}>Xem trước giao diện</span>
            <span className="stg-preview-status">
              <span className="stg-preview-dot" />
              {hasUnsavedChanges ? 'Đang xem trước' : 'Đang sử dụng'}
            </span>
          </div>

          <div
            className="stg-mini-window"
            style={{
              background: previewDark ? '#0F172A' : '#F8FAFC',
              borderRadius: previewRadius + 4,
            }}
          >
            {/* Mini Sidebar */}
            <div
              className="stg-mini-sidebar"
              style={{ background: sidebarBg }}
            >
              <div className="stg-mini-brand">
                <span
                  className="stg-mini-brand-badge"
                  style={{ background: primaryColor, color: contrastText }}
                >
                  E
                </span>
                <span>Elearn</span>
              </div>

              <div
                className="stg-mini-nav-item active"
                style={{
                  background: primaryColor,
                  color: contrastText,
                  borderRadius: Math.max(4, previewRadius - 3),
                }}
              >
                <LuLayoutGrid size={11} />
                <span>Tổng quan</span>
              </div>

              <div className="stg-mini-nav-item">
                {isLecturer ? <LuFileText size={11} /> : <LuScanFace size={11} />}
                <span>{isLecturer ? 'Tài liệu' : 'Khuôn mặt'}</span>
              </div>

              <div className="stg-mini-nav-item">
                <LuSettings size={11} />
                <span>Cài đặt</span>
              </div>
            </div>

            {/* Mini Main Content */}
            <div
              className="stg-mini-main"
              style={{
                padding: density === 'compact' ? '10px 10px' : '14px 14px',
                gap: density === 'compact' ? 7 : 10,
              }}
            >
              <div
                className="stg-mini-skeleton-card"
                style={{
                  background: previewDark ? '#1E293B' : '#FFFFFF',
                  borderColor: previewDark ? '#334155' : '#E2E8F0',
                  borderRadius: previewRadius,
                  padding: density === 'compact' ? 8 : 11,
                }}
              >
                <div
                  className="stg-mini-line"
                  style={{
                    width: '55%',
                    background: previewDark ? '#475569' : '#CBD5E1',
                  }}
                />
                <div
                  className="stg-mini-line"
                  style={{
                    width: '88%',
                    background: previewDark ? '#334155' : '#E2E8F0',
                  }}
                />
                <div
                  className="stg-mini-line"
                  style={{
                    width: '70%',
                    background: previewDark ? '#334155' : '#E2E8F0',
                  }}
                />
              </div>

              <button
                type="button"
                className="stg-mini-cta"
                style={{
                  background: primaryColor,
                  color: contrastText,
                  borderRadius: Math.max(4, previewRadius - 2),
                }}
                onClick={onSaveClick}
              >
                Lưu thay đổi
              </button>
            </div>
          </div>

          <p className="stg-preview-hint">
            Màu chữ nút và mục đang chọn tự động cân bằng độ tương phản theo mã màu bạn chọn.
          </p>
        </div>
      </div>
    </section>
  );
}
