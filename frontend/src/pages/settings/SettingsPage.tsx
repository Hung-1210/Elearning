import { useEffect, useMemo, useState } from 'react';
import {
  LuBell,
  LuCheck,
  LuHouse,
  LuInfo,
  LuPalette,
  LuRotateCcw,
  LuSave,
  LuShieldCheck,
  LuSlidersHorizontal,
  LuUser,
} from 'react-icons/lu';
import Sidebar, { MobileMenuButton } from '../../components/layout/Sidebar';
import { authApi, classApi } from '../../api';
import { useAuthStore } from '../../store/authStore';
import { useLayoutStore } from '../../store/layoutStore';
import type { ClassInfo } from '../../types';
import {
  DEFAULT_USER_PREFERENCES,
  applyAppearanceToDom,
  type NotificationPrefs,
  type SettingsSection,
  type UserPreferences,
} from './settingsConfig';
import { SettingsProfileBanner } from './components/SettingsProfileBanner';
import { AppearanceCard } from './components/AppearanceCard';
import { ExperienceCard } from './components/ExperienceCard';
import { SecurityCard } from './components/SecurityCard';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { NotificationsCard } from './components/NotificationsCard';
import { ProfileSection } from './components/ProfileSection';
import { SystemInfoSection } from './components/SystemInfoSection';
import './SettingsPage.css';

const SUBNAV_ITEMS: {
  key: SettingsSection;
  label: string;
  icon: typeof LuHouse;
}[] = [
  { key: 'overview', label: 'Tổng quan', icon: LuHouse },
  { key: 'appearance', label: 'Giao diện & cá nhân hóa', icon: LuPalette },
  { key: 'profile', label: 'Hồ sơ cá nhân', icon: LuUser },
  { key: 'security', label: 'Bảo mật tài khoản', icon: LuShieldCheck },
  { key: 'notifications', label: 'Thông báo', icon: LuBell },
  { key: 'experience', label: 'Tùy chỉnh trải nghiệm', icon: LuSlidersHorizontal },
  { key: 'system', label: 'Thông tin hệ thống', icon: LuInfo },
];

export default function SettingsPage() {
  const { user } = useAuthStore();
  const {
    sidebarCollapsed,
    theme,
    primaryColor,
    sidebarBg,
    density,
    radius,
    defaultSidebarCollapsed,
    notifications,
    lastPasswordChangedAt,
    saveUserPreferences,
    resetUserPreferences,
    recordPasswordChanged,
  } = useLayoutStore();

  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [loginId, setLoginId] = useState<string>(user?.loginId || '');
  const [displayName, setDisplayName] = useState<string>(user?.name || '');
  const [activeSection, setActiveSection] = useState<SettingsSection>('overview');
  const [showChangePwModal, setShowChangePwModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Saved snapshot from store
  const savedPrefs: UserPreferences = useMemo(
    () => ({
      theme,
      primaryColor,
      sidebarBg,
      density,
      radius,
      defaultSidebarCollapsed,
      notifications,
      lastPasswordChangedAt,
    }),
    [
      theme,
      primaryColor,
      sidebarBg,
      density,
      radius,
      defaultSidebarCollapsed,
      notifications,
      lastPasswordChangedAt,
    ],
  );

  // Local draft state for instant live preview before saving
  const [draft, setDraft] = useState<UserPreferences>(savedPrefs);

  useEffect(() => {
    setDraft(savedPrefs);
  }, [savedPrefs]);

  // Apply live preview to DOM whenever draft changes; restore saved state on unmount if unsaved
  useEffect(() => {
    applyAppearanceToDom(draft);
  }, [draft.theme, draft.primaryColor, draft.sidebarBg, draft.density, draft.radius]);

  useEffect(() => {
    return () => {
      const current = useLayoutStore.getState();
      applyAppearanceToDom({
        theme: current.theme,
        primaryColor: current.primaryColor,
        sidebarBg: current.sidebarBg,
        density: current.density,
        radius: current.radius,
      });
    };
  }, []);

  useEffect(() => {
    classApi
      .getAll()
      .then((res) => setClasses(res.data.data || []))
      .catch(() => {});

    authApi
      .getMe()
      .then((res) => {
        const me = res.data.data?.user;
        if (me?.loginId) setLoginId(me.loginId);
        if (me?.name) setDisplayName(me.name);
      })
      .catch(() => {});
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const hasUnsavedChanges = useMemo(() => {
    return (
      draft.theme !== savedPrefs.theme ||
      draft.primaryColor.toUpperCase() !== savedPrefs.primaryColor.toUpperCase() ||
      draft.sidebarBg.toUpperCase() !== savedPrefs.sidebarBg.toUpperCase() ||
      draft.density !== savedPrefs.density ||
      draft.radius !== savedPrefs.radius ||
      draft.defaultSidebarCollapsed !== savedPrefs.defaultSidebarCollapsed ||
      draft.notifications.exercises !== savedPrefs.notifications.exercises ||
      draft.notifications.meetings !== savedPrefs.notifications.meetings ||
      draft.notifications.classes !== savedPrefs.notifications.classes ||
      draft.notifications.documents !== savedPrefs.notifications.documents ||
      draft.notifications.exams !== savedPrefs.notifications.exams
    );
  }, [draft, savedPrefs]);

  const handleSaveAll = () => {
    saveUserPreferences(draft, user?.userId ?? null);
    showToast('Đã lưu cài đặt cá nhân hóa cho tài khoản của bạn!');
  };

  const handleResetDefaults = () => {
    resetUserPreferences(user?.userId ?? null);
    setDraft({
      ...DEFAULT_USER_PREFERENCES,
      lastPasswordChangedAt: savedPrefs.lastPasswordChangedAt,
    });
    showToast('Đã khôi phục cài đặt mặc định.');
  };

  const handleToggleNotification = (key: keyof NotificationPrefs, value: boolean) => {
    const nextDraft: UserPreferences = {
      ...draft,
      notifications: {
        ...draft.notifications,
        [key]: value,
      },
    };
    setDraft(nextDraft);
    // Persist notification toggle immediately so switches feel responsive & reliable
    saveUserPreferences(nextDraft, user?.userId ?? null);
  };

  const initials = displayName
    ? displayName
        .split(' ')
        .map((w) => w[0])
        .slice(-2)
        .join('')
        .toUpperCase()
    : '?';

  const isLecturer = Boolean(user?.isLecturer);

  return (
    <div className="app-layout">
      <Sidebar classes={classes} />

      <div className={`main-content ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        {/* Top Header */}
        <header className="page-header" style={{ height: 'auto', minHeight: 72, paddingTop: 12, paddingBottom: 12 }}>
          <div className="stg-header-bar w-full">
            <div className="stg-header-title-wrap">
              <MobileMenuButton />
              <div>
                <h1 className="stg-header-title">Cài đặt</h1>
                <p className="stg-header-subtitle">
                  Cá nhân hóa trải nghiệm học tập và quản lý tài khoản
                </p>
              </div>
            </div>

            <div className="stg-header-actions">
              <button
                type="button"
                id="btn-reset-settings"
                className="btn btn-outline btn-sm"
                onClick={handleResetDefaults}
              >
                <LuRotateCcw size={14} />
                Khôi phục mặc định
              </button>
              <button
                type="button"
                id="btn-save-settings"
                className="btn btn-primary btn-sm"
                onClick={handleSaveAll}
                disabled={!hasUnsavedChanges}
              >
                <LuSave size={14} />
                Lưu thay đổi
              </button>
            </div>
          </div>
        </header>

        <main className="page-content">
          <div className="stg-page">
            {/* User Account Banner */}
            <SettingsProfileBanner
              name={displayName}
              loginId={loginId}
              isLecturer={isLecturer}
              initials={initials}
              onEditProfile={() => setActiveSection('profile')}
            />

            {/* 2-Column Workspace: Settings Sub-Sidebar + Content */}
            <div className="stg-workspace">
              <nav className="stg-subnav" aria-label="Điều hướng cài đặt">
                {SUBNAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      id={`stg-nav-${item.key}`}
                      className={`stg-subnav-item ${isActive ? 'active' : ''}`}
                      onClick={() => setActiveSection(item.key)}
                    >
                      <Icon size={17} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="stg-content-col">
                {/* 1. TỔNG QUAN (khớp bố cục toàn diện như ảnh tham chiếu) */}
                {activeSection === 'overview' && (
                  <>
                    <AppearanceCard
                      theme={draft.theme}
                      primaryColor={draft.primaryColor}
                      sidebarBg={draft.sidebarBg}
                      density={draft.density}
                      radius={draft.radius}
                      isLecturer={isLecturer}
                      hasUnsavedChanges={hasUnsavedChanges}
                      onChangeTheme={(val) => setDraft((p) => ({ ...p, theme: val }))}
                      onChangePrimaryColor={(hex) => setDraft((p) => ({ ...p, primaryColor: hex }))}
                      onChangeSidebarBg={(hex) => setDraft((p) => ({ ...p, sidebarBg: hex }))}
                      onSaveClick={handleSaveAll}
                    />

                    <div className="stg-overview-bottom-grid">
                      <ExperienceCard
                        density={draft.density}
                        radius={draft.radius}
                        defaultSidebarCollapsed={draft.defaultSidebarCollapsed}
                        onChangeDensity={(val) => setDraft((p) => ({ ...p, density: val }))}
                        onChangeRadius={(val) => setDraft((p) => ({ ...p, radius: val }))}
                        onChangeDefaultSidebarCollapsed={(val) =>
                          setDraft((p) => ({ ...p, defaultSidebarCollapsed: val }))
                        }
                      />

                      <SecurityCard
                        lastPasswordChangedAt={savedPrefs.lastPasswordChangedAt}
                        onOpenChangePassword={() => setShowChangePwModal(true)}
                      />

                      <NotificationsCard
                        notifications={draft.notifications}
                        onToggle={handleToggleNotification}
                        compactPreview
                        onViewAll={() => setActiveSection('notifications')}
                      />
                    </div>
                  </>
                )}

                {/* 2. GIAO DIỆN & CÁ NHÂN HÓA */}
                {activeSection === 'appearance' && (
                  <AppearanceCard
                    theme={draft.theme}
                    primaryColor={draft.primaryColor}
                    sidebarBg={draft.sidebarBg}
                    density={draft.density}
                    radius={draft.radius}
                    isLecturer={isLecturer}
                    hasUnsavedChanges={hasUnsavedChanges}
                    onChangeTheme={(val) => setDraft((p) => ({ ...p, theme: val }))}
                    onChangePrimaryColor={(hex) => setDraft((p) => ({ ...p, primaryColor: hex }))}
                    onChangeSidebarBg={(hex) => setDraft((p) => ({ ...p, sidebarBg: hex }))}
                    onSaveClick={handleSaveAll}
                  />
                )}

                {/* 3. HỒ SƠ CÁ NHÂN */}
                {activeSection === 'profile' && (
                  <ProfileSection
                    name={displayName}
                    loginId={loginId}
                    isLecturer={isLecturer}
                    initials={initials}
                    onProfileUpdated={(newName) => {
                      setDisplayName(newName);
                      showToast('Đã cập nhật tên hiển thị thành công!');
                    }}
                  />
                )}

                {/* 4. BẢO MẬT TÀI KHOẢN */}
                {activeSection === 'security' && (
                  <SecurityCard
                    lastPasswordChangedAt={savedPrefs.lastPasswordChangedAt}
                    onOpenChangePassword={() => setShowChangePwModal(true)}
                    expanded
                  />
                )}

                {/* 5. THÔNG BÁO */}
                {activeSection === 'notifications' && (
                  <NotificationsCard
                    notifications={draft.notifications}
                    onToggle={handleToggleNotification}
                  />
                )}

                {/* 6. TÙY CHỈNH TRẢI NGHIỆM */}
                {activeSection === 'experience' && (
                  <ExperienceCard
                    density={draft.density}
                    radius={draft.radius}
                    defaultSidebarCollapsed={draft.defaultSidebarCollapsed}
                    onChangeDensity={(val) => setDraft((p) => ({ ...p, density: val }))}
                    onChangeRadius={(val) => setDraft((p) => ({ ...p, radius: val }))}
                    onChangeDefaultSidebarCollapsed={(val) =>
                      setDraft((p) => ({ ...p, defaultSidebarCollapsed: val }))
                    }
                  />
                )}

                {/* 7. THÔNG TIN HỆ THỐNG */}
                {activeSection === 'system' && <SystemInfoSection />}

                {/* Sticky Unsaved Changes Bar */}
                {hasUnsavedChanges && (
                  <div className="stg-save-bar">
                    <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                      Bạn đang xem trước các thay đổi giao diện chưa được lưu.
                    </span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setDraft(savedPrefs)}
                      >
                        Hủy thay đổi
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleSaveAll}
                      >
                        <LuSave size={14} />
                        Lưu thay đổi
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Modal Đổi mật khẩu */}
      <ChangePasswordModal
        open={showChangePwModal}
        onClose={() => setShowChangePwModal(false)}
        onSuccess={(changedAtIso) => {
          recordPasswordChanged(changedAtIso, user?.userId ?? null);
          showToast('Đổi mật khẩu thành công!');
        }}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div className="stg-toast" role="status">
          <LuCheck size={16} style={{ color: '#34D399' }} />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
