import { cx } from '../../lib/cx';
import { t } from '../../i18n';
import { STATUS_MAP, type StatusKind, type StatusValue, type Tone } from '../../domain/status';
import { TONE_CLASSES } from './tones';

/**
 * Unified status badge (spec §0.5). Colour and text both come from STATUS_MAP;
 * text is always present so meaning never depends on colour alone. Text uses the
 * body colour on a tinted fill to keep WCAG AA contrast for every tone.
 */
export function StatusBadge<K extends StatusKind>({ kind, value, suffix }: { kind: K; value: StatusValue<K>; suffix?: string }) {
  const def = (STATUS_MAP[kind] as Record<string, { label: Parameters<typeof t>[0]; tone: Tone }>)[value as string];
  if (!def) return null;
  const tone = TONE_CLASSES[def.tone];
  return (
    <span
      data-tone={def.tone}
      className={cx('inline-flex h-badgeHeight items-center gap-2 whitespace-nowrap rounded-pill border px-3 text-sm font-medium text-text', tone.fill)}
    >
      <span aria-hidden className={cx('h-dot w-dot rounded-pill', tone.dot)} />
      {t(def.label)}
      {suffix && <span className="text-textMuted">{suffix}</span>}
    </span>
  );
}

/** Small numeric badge (sidebar counts, notification bell) in the accent colour. */
export function CountBadge({ count, label }: { count: number; label: string }) {
  if (count <= 0) return null;
  return (
    <span aria-label={label} className="inline-flex h-6 min-w-6 items-center justify-center rounded-pill bg-accent px-2 text-xs font-bold text-text">
      {count > 99 ? '99+' : count}
    </span>
  );
}
