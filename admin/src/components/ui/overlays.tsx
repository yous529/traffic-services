import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X, ZoomIn } from 'lucide-react';
import { cx } from '../../lib/cx';
import { t } from '../../i18n';
import { Button, IconButton, type ButtonVariant } from './Button';

/** Escape-to-close, initial focus, focus restore and simple focus trap. */
function useDialogBehaviour(open: boolean, onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusables = () =>
      Array.from(panel?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]):not([tabindex="-1"]), select, textarea, [tabindex="0"]') ?? []);
    (focusables()[0] ?? panel)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
      }
      if (e.key === 'Tab') {
        const items = focusables();
        const first = items[0];
        const last = items[items.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    panel?.addEventListener('keydown', onKey);
    return () => {
      panel?.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [open]);

  return panelRef;
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const titleId = useId();
  const panelRef = useDialogBehaviour(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <div aria-hidden className="absolute inset-0 bg-text/45" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx('relative flex max-h-full w-full flex-col rounded-card border border-border bg-surface', wide ? 'max-w-drawerWidth' : 'max-w-modalWidth')}
      >
        <header className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-text">
            {title}
          </h2>
          <IconButton label={t('common.close')} icon={<X size={20} aria-hidden />} onClick={onClose} />
        </header>
        <div className="overflow-y-auto px-6 py-4">{children}</div>
        {footer && <footer className="flex items-center justify-end gap-2 border-t border-border px-6 py-4">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  variant = 'primary',
  loading,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel?: string;
  variant?: ButtonVariant;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {t('common.cancel')}
          </Button>
          <Button variant={variant} onClick={onConfirm} loading={loading}>
            {confirmLabel ?? t('common.confirm')}
          </Button>
        </>
      }
    >
      <div className="text-base text-text">{body}</div>
    </Modal>
  );
}

/** Side drawer that opens over the list without leaving the page (spec §3.1). */
export function Drawer({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  wide,
}: {
  open: boolean;
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const titleId = useId();
  const panelRef = useDialogBehaviour(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-40">
      <div aria-hidden className="absolute inset-0 bg-text/45" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx('absolute inset-y-0 end-0 flex w-full flex-col border-s border-border bg-bg', wide ? 'max-w-drawerWideWidth' : 'max-w-drawerWidth')}
      >
        <header className="flex items-center justify-between gap-4 border-b border-border bg-surface px-6 py-4">
          <div className="flex flex-col gap-1">
            <h2 id={titleId} className="text-xl font-bold text-text">
              {title}
            </h2>
            {subtitle && <div className="flex items-center gap-2 text-sm text-textMuted">{subtitle}</div>}
          </div>
          <IconButton label={t('common.close')} icon={<X size={22} aria-hidden />} onClick={onClose} />
        </header>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
        {footer && <footer className="flex flex-wrap items-center gap-2 border-t border-border bg-surface px-6 py-4">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

/** Thumbnail that enlarges in a modal when clicked. */
export function ZoomableImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${t('common.zoomImage')}: ${alt}`}
        className={cx('group relative overflow-hidden rounded-field border border-border bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary', className)}
      >
        <img src={src} alt={alt} className="h-full w-full object-cover" />
        <span className="absolute inset-0 hidden items-center justify-center bg-text/45 text-surface group-hover:flex">
          <ZoomIn size={20} aria-hidden />
        </span>
      </button>
      <Modal open={open} title={alt} onClose={() => setOpen(false)} wide>
        <img src={src} alt={alt} className="mx-auto max-h-previewMaxHeight w-auto object-contain" />
      </Modal>
    </>
  );
}
