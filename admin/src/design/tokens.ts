/**
 * Design tokens — the single source of truth (spec §0.4).
 * Tailwind's theme is generated from this file, and charts/maps/QR import it directly.
 * No colour, size or radius may be written anywhere else.
 */
export const colors = {
  primary: '#0B6B57',
  primaryDark: '#08503F',
  police: '#0F2A43',
  accent: '#C8A24B',
  success: '#1E9E6A',
  warning: '#B78200',
  danger: '#D64545',
  bg: '#F6F8F7',
  surface: '#FFFFFF',
  text: '#1B2420',
  textMuted: '#5C6B66',
  border: '#DDE3E1',
} as const;

export type ColorToken = keyof typeof colors;

/** Spacing scale: 4, 8, 12, 16, 24, 32, 48 (keys follow Tailwind's 4px unit). */
export const spacing = {
  '0': '0px',
  /** hairline — used only for 1px rails/offsets matching the border width */
  px: '1px',
  '1': '4px',
  '2': '8px',
  '3': '12px',
  '4': '16px',
  '6': '24px',
  '8': '32px',
  '12': '48px',
} as const;

export const radius = {
  none: '0px',
  field: '8px',
  card: '12px',
  pill: '999px',
} as const;

/** Font sizes: 12, 14, 16, 18, 22, 28. */
export const fontSize = {
  xs: '12px',
  sm: '14px',
  base: '16px',
  lg: '18px',
  xl: '22px',
  '2xl': '28px',
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

/**
 * Layout dimensions. The spec fixes the frame (1440×1024, min width 1280) but not
 * component dimensions; they are defined here once so no size is written ad hoc.
 */
export const layout = {
  minPageWidth: '1280px',
  sidebarWidth: '264px',
  topbarHeight: '64px',
  drawerWidth: '640px',
  drawerWideWidth: '960px',
  modalWidth: '520px',
  controlHeight: '44px',
  controlHeightSm: '36px',
  badgeHeight: '28px',
  dot: '8px',
  mapHeight: '440px',
  chartHeight: '260px',
  thumb: '96px',
  previewMaxHeight: '560px',
  popoverWidth: '380px',
  calendarSlotMinHeight: '480px',
  qrSize: '160px',
} as const;

/** Opacity steps: tinted fills, scrims, disabled controls. */
export const opacity = {
  '0': '0',
  '14': '0.14',
  '45': '0.45',
  '50': '0.5',
  '100': '1',
} as const;

export const fontFamily = ['"IBM Plex Sans Arabic"', 'sans-serif'];

/** Opacity used for tinted status backgrounds (badge fill = token at this alpha). */
export const tintAlpha = 0.14;

/** Converts a token hex to rgba — used by charts/maps that cannot use Tailwind classes. */
export function withAlpha(token: ColorToken, alpha: number): string {
  const hex = colors[token].replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
