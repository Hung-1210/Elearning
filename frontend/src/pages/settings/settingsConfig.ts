export type ThemeMode = 'light' | 'dark' | 'system';
export type DensityMode = 'comfortable' | 'compact';
export type RadiusMode = 'sm' | 'md' | 'lg';

export type SettingsSection =
  | 'overview'
  | 'appearance'
  | 'profile'
  | 'security'
  | 'notifications'
  | 'experience'
  | 'system';

export interface NotificationPrefs {
  exercises: boolean;
  meetings: boolean;
  classes: boolean;
  documents: boolean;
  exams: boolean;
}

export interface UserPreferences {
  theme: ThemeMode;
  primaryColor: string;
  sidebarBg: string;
  density: DensityMode;
  radius: RadiusMode;
  defaultSidebarCollapsed: boolean;
  notifications: NotificationPrefs;
  lastPasswordChangedAt: string | null;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: 'light',
  primaryColor: '#5145E5',
  sidebarBg: '#1E1B4B',
  density: 'comfortable',
  radius: 'md',
  defaultSidebarCollapsed: false,
  notifications: {
    exercises: true,
    meetings: true,
    classes: true,
    documents: true,
    exams: true,
  },
  lastPasswordChangedAt: null,
};

export interface ColorPreset {
  id: string;
  name: string;
  hex: string;
}

export const PRIMARY_COLOR_PRESETS: ColorPreset[] = [
  { id: 'indigo', name: 'Indigo', hex: '#5145E5' },
  { id: 'blue', name: 'Blue', hex: '#2563EB' },
  { id: 'cyan', name: 'Cyan', hex: '#0891B2' },
  { id: 'green', name: 'Green', hex: '#10B981' },
  { id: 'orange', name: 'Orange', hex: '#F59E0B' },
  { id: 'pink', name: 'Pink', hex: '#EC4899' },
  { id: 'violet', name: 'Violet', hex: '#7C3AED' },
  { id: 'slate', name: 'Slate', hex: '#334155' },
];

export const SIDEBAR_COLOR_PRESETS: ColorPreset[] = [
  { id: 'midnight-navy', name: 'Midnight Navy', hex: '#1E1B4B' },
  { id: 'slate', name: 'Slate', hex: '#1E293B' },
  { id: 'deep-violet', name: 'Deep Violet', hex: '#2E1065' },
  { id: 'dark-teal', name: 'Dark Teal', hex: '#0F3D3E' },
];

export function isValidHexColor(hex: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(hex.trim());
}

export function normalizeHex(hex: string, fallback = '#5145E5'): string {
  const clean = hex.trim().toUpperCase();
  const withHash = clean.startsWith('#') ? clean : `#${clean}`;
  return isValidHexColor(withHash) ? withHash : fallback;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const safe = normalizeHex(hex);
  const num = parseInt(safe.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/** Mix a hex color toward black (amount < 0) or white (amount > 0) */
export function shadeHex(hex: string, amount: number): string {
  const { r, g, b } = hexToRgb(hex);
  if (amount < 0) {
    const f = 1 + amount;
    return rgbToHex(r * f, g * f, b * f);
  }
  return rgbToHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount);
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Return '#FFFFFF' or '#0F172A' for best WCAG contrast on given background HEX */
export function getContrastTextColor(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65 ? '#0F172A' : '#FFFFFF';
}

export function resolveEffectiveTheme(theme: ThemeMode): 'light' | 'dark' {
  if (theme === 'light' || theme === 'dark') return theme;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

const RADIUS_TOKENS: Record<RadiusMode, { sm: string; md: string; lg: string }> = {
  sm: { sm: '4px', md: '6px', lg: '8px' },
  md: { sm: '8px', md: '12px', lg: '16px' },
  lg: { sm: '12px', md: '18px', lg: '24px' },
};

/** Apply full theme, accent color, sidebar color, density, and radius tokens to DOM */
export function applyAppearanceToDom(prefs: Pick<UserPreferences, 'theme' | 'primaryColor' | 'sidebarBg' | 'density' | 'radius'>): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const effectiveTheme = resolveEffectiveTheme(prefs.theme);

  root.setAttribute('data-theme', effectiveTheme);
  root.setAttribute('data-density', prefs.density || 'comfortable');
  root.setAttribute('data-radius', prefs.radius || 'md');

  const primary = normalizeHex(prefs.primaryColor, DEFAULT_USER_PREFERENCES.primaryColor);
  const primaryDark = shadeHex(primary, -0.18);
  const primaryLight = shadeHex(primary, 0.35);
  const primarySubtle =
    effectiveTheme === 'dark' ? hexToRgba(primary, 0.18) : hexToRgba(primary, 0.1);
  const primaryContrast = getContrastTextColor(primary);

  root.style.setProperty('--color-primary', primary);
  root.style.setProperty('--color-primary-dark', primaryDark);
  root.style.setProperty('--color-primary-light', primaryLight);
  root.style.setProperty('--color-primary-subtle', primarySubtle);
  root.style.setProperty('--color-primary-contrast', primaryContrast);

  const sidebarBg = normalizeHex(prefs.sidebarBg, DEFAULT_USER_PREFERENCES.sidebarBg);
  const sidebarActive = shadeHex(sidebarBg, 0.14);
  root.style.setProperty('--color-sidebar-bg', sidebarBg);
  root.style.setProperty('--color-sidebar-active', sidebarActive);

  const radii = RADIUS_TOKENS[prefs.radius] ?? RADIUS_TOKENS.md;
  root.style.setProperty('--radius-sm', radii.sm);
  root.style.setProperty('--radius-md', radii.md);
  root.style.setProperty('--radius-lg', radii.lg);
}
