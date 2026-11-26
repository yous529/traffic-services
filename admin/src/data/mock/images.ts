/**
 * Generated SVG placeholders for mock documents/photos (no binary assets needed).
 * Colours come from the design tokens only.
 */
import { colors } from '../../design/tokens';

const toDataUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

const FONT = `font-family="IBM Plex Sans Arabic, sans-serif"`;

export function personPhoto(seed: number, female: boolean): string {
  const tones = [colors.border, colors.bg, colors.surface];
  const bg = tones[seed % tones.length] ?? colors.bg;
  const head = female
    ? `<path d="M60 26c-20 0-30 14-30 32 0 10 2 22 6 30h48c4-8 6-20 6-30 0-18-10-32-30-32z" fill="${colors.police}"/><circle cx="60" cy="56" r="20" fill="${colors.accent}"/>`
    : `<circle cx="60" cy="54" r="22" fill="${colors.accent}"/><path d="M38 46c2-14 12-22 22-22s20 8 22 22c-6-6-14-8-22-8s-16 2-22 8z" fill="${colors.text}"/>`;
  return toDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 150"><rect width="120" height="150" fill="${bg}"/>${head}<path d="M18 150c4-30 20-46 42-46s38 16 42 46z" fill="${female ? colors.police : colors.primaryDark}"/></svg>`,
  );
}

/** A stylised official paper with a header band, title and filled lines. */
export function documentImage(title: string, subtitle: string, accent: string = colors.primary): string {
  const lines = Array.from({ length: 7 }, (_, i) => {
    const width = 220 - ((i * 37) % 90);
    return `<rect x="${300 - 40 - width}" y="${150 + i * 34}" width="${width}" height="10" rx="5" fill="${colors.border}"/>`;
  }).join('');
  return toDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 420"><rect width="300" height="420" fill="${colors.surface}" stroke="${colors.border}" stroke-width="4"/><rect width="300" height="70" fill="${accent}"/><text x="150" y="44" text-anchor="middle" direction="rtl" ${FONT} font-size="20" font-weight="700" fill="${colors.surface}">${title}</text><text x="150" y="112" text-anchor="middle" direction="rtl" ${FONT} font-size="15" fill="${colors.textMuted}">${subtitle}</text>${lines}<circle cx="70" cy="370" r="28" fill="none" stroke="${accent}" stroke-width="4"/><rect x="150" y="360" width="110" height="10" rx="5" fill="${colors.border}"/></svg>`,
  );
}

/** Photo-like paper licence (landscape card) used for conversion requests. */
export function paperLicenseImage(holder: string, number: string): string {
  return toDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 300"><rect width="480" height="300" fill="${colors.bg}"/><rect x="20" y="20" width="440" height="260" rx="12" fill="${colors.surface}" stroke="${colors.warning}" stroke-width="4"/><rect x="20" y="20" width="440" height="54" rx="12" fill="${colors.warning}"/><text x="240" y="56" text-anchor="middle" direction="rtl" ${FONT} font-size="22" font-weight="700" fill="${colors.surface}">رخصة قيادة</text><rect x="44" y="96" width="110" height="140" fill="${colors.border}"/><text x="430" y="120" text-anchor="start" direction="rtl" ${FONT} font-size="18" fill="${colors.text}">${holder}</text><text x="430" y="160" text-anchor="start" direction="rtl" ${FONT} font-size="18" fill="${colors.text}">رقم: ${number}</text><rect x="190" y="190" width="240" height="10" rx="5" fill="${colors.border}"/><rect x="230" y="216" width="200" height="10" rx="5" fill="${colors.border}"/></svg>`,
  );
}

/** Road-scene placeholder for incident photos. */
export function incidentPhoto(seed: number): string {
  const carA = seed % 2 === 0 ? colors.danger : colors.police;
  const carB = seed % 3 === 0 ? colors.accent : colors.surface;
  const shift = (seed * 23) % 60;
  return toDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260"><rect width="400" height="260" fill="${colors.bg}"/><rect y="120" width="400" height="140" fill="${colors.text}"/><rect x="0" y="186" width="400" height="6" fill="${colors.accent}"/><rect x="${70 + shift}" y="140" width="120" height="48" rx="12" fill="${carA}"/><rect x="${200 + shift / 2}" y="150" width="110" height="46" rx="12" fill="${carB}" stroke="${colors.border}" stroke-width="3"/><circle cx="${100 + shift}" cy="192" r="12" fill="${colors.textMuted}"/><circle cx="${165 + shift}" cy="192" r="12" fill="${colors.textMuted}"/><circle cx="${228 + shift / 2}" cy="198" r="12" fill="${colors.textMuted}"/><circle cx="${288 + shift / 2}" cy="198" r="12" fill="${colors.textMuted}"/><rect x="20" y="40" width="70" height="80" fill="${colors.border}"/><rect x="310" y="30" width="70" height="90" fill="${colors.border}"/></svg>`,
  );
}
