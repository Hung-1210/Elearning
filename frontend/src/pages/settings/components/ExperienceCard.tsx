import { LuSlidersHorizontal } from 'react-icons/lu';
import type { DensityMode, RadiusMode } from '../settingsConfig';

interface ExperienceCardProps {
  density: DensityMode;
  radius: RadiusMode;
  defaultSidebarCollapsed: boolean;
  onChangeDensity: (density: DensityMode) => void;
  onChangeRadius: (radius: RadiusMode) => void;
  onChangeDefaultSidebarCollapsed: (collapsed: boolean) => void;
}

const RADIUS_OPTIONS: { key: RadiusMode; label: string; boxRadius: number }[] = [
  { key: 'sm', label: 'Ít bo góc', boxRadius: 4 },
  { key: 'md', label: 'Bo góc vừa', boxRadius: 9 },
  { key: 'lg', label: 'Bo góc nhiều', boxRadius: 14 },
];

export function ExperienceCard({
  density,
  radius,
  defaultSidebarCollapsed,
  onChangeDensity,
  onChangeRadius,
  onChangeDefaultSidebarCollapsed,
}: ExperienceCardProps) {
  return (
    <section className="stg-card stg-equal-card">
      <div className="stg-card-head">
        <div className="stg-card-head-left">
          <div className="stg-card-icon">
            <LuSlidersHorizontal size={18} />
          </div>
          <div>
            <h3 className="stg-card-title">Bố cục giao diện</h3>
            <p className="stg-card-subtitle">Điều chỉnh cách hiển thị phù hợp với bạn</p>
          </div>
        </div>
      </div>

      <div className="stg-card-body-col">
        {/* 5.1 Kiểu bố cục */}
        <div>
          <div className="stg-label">Kiểu bố cục</div>
          <div className="stg-segment-2">
            <button
              type="button"
              className={`stg-segment-btn ${density === 'comfortable' ? 'active' : ''}`}
              onClick={() => onChangeDensity('comfortable')}
            >
              Thoải mái
            </button>
            <button
              type="button"
              className={`stg-segment-btn ${density === 'compact' ? 'active' : ''}`}
              onClick={() => onChangeDensity('compact')}
            >
              Thu gọn
            </button>
          </div>
        </div>

        {/* 5.2 Bo góc giao diện */}
        <div>
          <div className="stg-label">Bo góc</div>
          <div className="stg-radius-grid">
            {RADIUS_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`stg-radius-btn ${radius === opt.key ? 'active' : ''}`}
                onClick={() => onChangeRadius(opt.key)}
                title={opt.label}
              >
                <span
                  className="stg-radius-sample"
                  style={{ borderRadius: opt.boxRadius }}
                />
                <span className="stg-radius-caption">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 5.3 Thu gọn Sidebar mặc định */}
        <label className="stg-checkbox-row" htmlFor="chk-default-sidebar-collapsed">
          <input
            id="chk-default-sidebar-collapsed"
            type="checkbox"
            checked={defaultSidebarCollapsed}
            onChange={(e) => onChangeDefaultSidebarCollapsed(e.target.checked)}
          />
          <span>Thu gọn thanh bên mặc định</span>
        </label>
      </div>
    </section>
  );
}
