import {
  LuBell,
  LuBookOpen,
  LuClipboardCheck,
  LuFileText,
  LuMessageSquare,
  LuVideo,
} from 'react-icons/lu';
import type { NotificationPrefs } from '../settingsConfig';
import { ToggleSwitch } from './ToggleSwitch';

interface NotificationsCardProps {
  notifications: NotificationPrefs;
  onToggle: (key: keyof NotificationPrefs, value: boolean) => void;
  compactPreview?: boolean;
  onViewAll?: () => void;
}

const NOTIFICATION_ITEMS: {
  key: keyof NotificationPrefs;
  title: string;
  desc: string;
  icon: typeof LuBookOpen;
}[] = [
  {
    key: 'exercises',
    title: 'Thông báo bài tập',
    desc: 'Nhắc khi có bài tập mới, sắp đến hạn hoặc đã được chấm điểm.',
    icon: LuBookOpen,
  },
  {
    key: 'meetings',
    title: 'Thông báo buổi học',
    desc: 'Thông báo trước giờ vào phòng Meet và khi có đợt điểm danh khuôn mặt.',
    icon: LuVideo,
  },
  {
    key: 'classes',
    title: 'Thông báo từ lớp học',
    desc: 'Cập nhật khi có thành viên mới, thay đổi thông tin hoặc trạng thái lớp.',
    icon: LuMessageSquare,
  },
  {
    key: 'documents',
    title: 'Thông báo tài liệu mới',
    desc: 'Báo khi giảng viên gắn tài liệu mới và tài liệu đã sẵn sàng cho Trợ giảng AI.',
    icon: LuFileText,
  },
  {
    key: 'exams',
    title: 'Thông báo lịch thi & kết quả thi',
    desc: 'Cảnh báo lịch mở đề thi, xác thực Pre-check và khi có điểm bài thi.',
    icon: LuClipboardCheck,
  },
];

export function NotificationsCard({
  notifications,
  onToggle,
  compactPreview = false,
  onViewAll,
}: NotificationsCardProps) {
  const visibleItems = compactPreview ? NOTIFICATION_ITEMS.slice(0, 3) : NOTIFICATION_ITEMS;

  return (
    <section className="stg-card stg-equal-card">
      <div className="stg-card-head">
        <div className="stg-card-head-left">
          <div className="stg-card-icon">
            <LuBell size={18} />
          </div>
          <div>
            <h3 className="stg-card-title">Thông báo</h3>
            <p className="stg-card-subtitle">Chọn loại thông báo bạn muốn nhận</p>
          </div>
        </div>
        {compactPreview && onViewAll && (
          <button type="button" className="stg-link-btn" onClick={onViewAll}>
            Tất cả (5)
          </button>
        )}
      </div>

      <div className="stg-notif-list">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.key} className="stg-notif-row">
              <div className="stg-notif-info">
                <span className="stg-notif-icon">
                  <Icon size={16} />
                </span>
                <div className="stg-notif-text">
                  <div className="stg-notif-title">{item.title}</div>
                  {!compactPreview && <div className="stg-notif-desc">{item.desc}</div>}
                </div>
              </div>
              <ToggleSwitch
                id={`toggle-notif-${item.key}`}
                checked={notifications[item.key]}
                onChange={(val) => onToggle(item.key, val)}
                ariaLabel={item.title}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
