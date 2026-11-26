import type { Config } from 'tailwindcss';
import { colors, fontFamily, fontSize, fontWeight, layout, opacity, radius, spacing } from './src/design/tokens';

/**
 * The theme is *replaced* (not extended) so only token values exist as classes:
 * e.g. `p-5`, `text-red-500` or `rounded-lg` simply do not compile.
 * RTL: components use logical utilities (ms-/me-/ps-/pe-/start-/end-).
 */
const sizeScale = { ...spacing, ...layout, full: '100%', auto: 'auto', screen: '100vh' };

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: { ...colors, transparent: 'transparent', current: 'currentColor' },
    spacing,
    // margins: spacing scale + the sidebar offset of the main column
    margin: { ...spacing, auto: 'auto', sidebarWidth: layout.sidebarWidth },
    borderRadius: radius,
    fontSize,
    fontWeight,
    fontFamily: { sans: fontFamily },
    boxShadow: { none: 'none' },
    opacity,
    borderWidth: { DEFAULT: '1px', '0': '0px', '2': '2px', '4': '4px' },
    width: sizeScale,
    minWidth: sizeScale,
    maxWidth: sizeScale,
    height: sizeScale,
    minHeight: sizeScale,
    maxHeight: sizeScale,
    extend: {},
  },
  plugins: [],
} satisfies Config;
