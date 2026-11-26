import type { Tone } from '../../domain/status';

export const TONE_CLASSES: Record<Tone, { fill: string; dot: string }> = {
  primary: { fill: 'bg-primary/14 border-primary', dot: 'bg-primary' },
  success: { fill: 'bg-success/14 border-success', dot: 'bg-success' },
  warning: { fill: 'bg-warning/14 border-warning', dot: 'bg-warning' },
  danger: { fill: 'bg-danger/14 border-danger', dot: 'bg-danger' },
  accent: { fill: 'bg-accent/14 border-accent', dot: 'bg-accent' },
  muted: { fill: 'bg-border border-border', dot: 'bg-textMuted' },
};
