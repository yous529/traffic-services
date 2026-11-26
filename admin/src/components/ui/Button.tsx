import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cx } from '../../lib/cx';
import { t } from '../../i18n';

export type ButtonVariant = 'primary' | 'secondary' | 'text' | 'danger';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-surface hover:bg-primaryDark active:bg-primaryDark',
  secondary: 'bg-surface text-primary border border-primary hover:bg-primary/14 active:bg-primary/14',
  text: 'bg-transparent text-primary hover:bg-primary/14 active:bg-primary/14',
  danger: 'bg-danger text-surface hover:brightness-90 active:brightness-75',
};

export const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/** Primary / secondary / text / danger button with pressed, disabled and loading states (spec §0.5). */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading = false, icon, fullWidth, disabled, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-card font-semibold transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-50',
        size === 'md' ? 'h-controlHeight min-w-controlHeight px-4 text-base' : 'h-controlHeightSm min-w-controlHeightSm px-3 text-sm',
        VARIANTS[variant],
        focusRing,
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 aria-hidden className="animate-spin" size={18} /> : icon}
      {loading && <span className="sr-only">{t('common.loading')}</span>}
      {children}
    </button>
  );
});

/** Square icon-only button — `label` is mandatory for screen readers (spec §0.9-5). */
export function IconButton({ label, icon, className, ...rest }: Omit<ButtonProps, 'children' | 'icon'> & { label: string; icon: ReactNode }) {
  return (
    <Button variant="text" aria-label={label} title={label} className={cx('px-0', className)} {...rest}>
      {icon}
    </Button>
  );
}
