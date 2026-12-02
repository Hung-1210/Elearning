import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DEFAULT_USER_PREFERENCES,
  applyAppearanceToDom,
  type DensityMode,
  type NotificationPrefs,
  type RadiusMode,
  type ThemeMode,
  type UserPreferences,
} from '../pages/settings/settingsConfig';

export type { ThemeMode, DensityMode, RadiusMode, NotificationPrefs, UserPreferences };

interface LayoutState {
  sidebarCollapsed: boolean;
  mobileSidebarOpen: boolean;
  activeUserKey: string;
  theme: ThemeMode;
  primaryColor: string;
  sidebarBg: string;
  density: DensityMode;
  radius: RadiusMode;
  defaultSidebarCollapsed: boolean;
  notifications: NotificationPrefs;
  lastPasswordChangedAt: string | null;
  preferencesByUser: Record<string, UserPreferences>;

  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  openMobileSidebar: () => void;
  closeMobileSidebar: () => void;
  toggleMobileSidebar: () => void;

  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  loadUserPreferences: (userId?: number | null) => void;
  saveUserPreferences: (prefs: UserPreferences, userId?: number | null) => void;
  resetUserPreferences: (userId?: number | null) => void;
  recordPasswordChanged: (isoDate: string, userId?: number | null) => void;
}

function getUserKey(userId?: number | null): string {
  return userId ? `user:${userId}` : 'guest';
}

function mergeWithDefaults(raw?: Partial<UserPreferences>): UserPreferences {
  return {
    ...DEFAULT_USER_PREFERENCES,
    ...(raw ?? {}),
    notifications: {
      ...DEFAULT_USER_PREFERENCES.notifications,
      ...(raw?.notifications ?? {}),
    },
  };
}

export const useLayoutStore = create<LayoutState>()(
  persist(
    (set, get) => ({
      sidebarCollapsed: false,
      mobileSidebarOpen: false,
      activeUserKey: 'guest',
      ...DEFAULT_USER_PREFERENCES,
      preferencesByUser: {},

      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      openMobileSidebar: () => set({ mobileSidebarOpen: true }),
      closeMobileSidebar: () => set({ mobileSidebarOpen: false }),
      toggleMobileSidebar: () =>
        set((state) => ({ mobileSidebarOpen: !state.mobileSidebarOpen })),

      setTheme: (theme) => {
        const state = get();
        const nextPrefs: UserPreferences = {
          theme,
          primaryColor: state.primaryColor,
          sidebarBg: state.sidebarBg,
          density: state.density,
          radius: state.radius,
          defaultSidebarCollapsed: state.defaultSidebarCollapsed,
          notifications: state.notifications,
          lastPasswordChangedAt: state.lastPasswordChangedAt,
        };
        applyAppearanceToDom(nextPrefs);
        set({
          theme,
          preferencesByUser: {
            ...state.preferencesByUser,
            [state.activeUserKey]: nextPrefs,
          },
        });
      },

      toggleTheme: () => {
        const state = get();
        const next: ThemeMode = state.theme === 'dark' ? 'light' : 'dark';
        state.setTheme(next);
      },

      loadUserPreferences: (userId) => {
        const key = getUserKey(userId);
        const state = get();
        const stored = state.preferencesByUser[key];
        const prefs = mergeWithDefaults(stored);
        applyAppearanceToDom(prefs);
        set({
          activeUserKey: key,
          ...prefs,
          sidebarCollapsed: prefs.defaultSidebarCollapsed,
        });
      },

      saveUserPreferences: (prefs, userId) => {
        const state = get();
        const key = userId !== undefined ? getUserKey(userId) : state.activeUserKey;
        const normalized = mergeWithDefaults(prefs);
        applyAppearanceToDom(normalized);
        set({
          activeUserKey: key,
          ...normalized,
          sidebarCollapsed: normalized.defaultSidebarCollapsed,
          preferencesByUser: {
            ...state.preferencesByUser,
            [key]: normalized,
          },
        });
      },

      resetUserPreferences: (userId) => {
        const state = get();
        const key = userId !== undefined ? getUserKey(userId) : state.activeUserKey;
        const fresh: UserPreferences = {
          ...DEFAULT_USER_PREFERENCES,
          lastPasswordChangedAt: state.lastPasswordChangedAt,
        };
        applyAppearanceToDom(fresh);
        set({
          activeUserKey: key,
          ...fresh,
          sidebarCollapsed: fresh.defaultSidebarCollapsed,
          preferencesByUser: {
            ...state.preferencesByUser,
            [key]: fresh,
          },
        });
      },

      recordPasswordChanged: (isoDate, userId) => {
        const state = get();
        const key = userId !== undefined ? getUserKey(userId) : state.activeUserKey;
        const current = mergeWithDefaults(state.preferencesByUser[key] ?? {
          theme: state.theme,
          primaryColor: state.primaryColor,
          sidebarBg: state.sidebarBg,
          density: state.density,
          radius: state.radius,
          defaultSidebarCollapsed: state.defaultSidebarCollapsed,
          notifications: state.notifications,
          lastPasswordChangedAt: state.lastPasswordChangedAt,
        });
        const updated: UserPreferences = { ...current, lastPasswordChangedAt: isoDate };
        set({
          lastPasswordChangedAt: isoDate,
          preferencesByUser: {
            ...state.preferencesByUser,
            [key]: updated,
          },
        });
      },
    }),
    {
      name: 'layout-storage',
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        activeUserKey: state.activeUserKey,
        theme: state.theme,
        primaryColor: state.primaryColor,
        sidebarBg: state.sidebarBg,
        density: state.density,
        radius: state.radius,
        defaultSidebarCollapsed: state.defaultSidebarCollapsed,
        notifications: state.notifications,
        lastPasswordChangedAt: state.lastPasswordChangedAt,
        preferencesByUser: state.preferencesByUser,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          applyAppearanceToDom({
            theme: state.theme || 'light',
            primaryColor: state.primaryColor || DEFAULT_USER_PREFERENCES.primaryColor,
            sidebarBg: state.sidebarBg || DEFAULT_USER_PREFERENCES.sidebarBg,
            density: state.density || 'comfortable',
            radius: state.radius || 'md',
          });
        }
      },
    },
  ),
);
