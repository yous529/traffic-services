import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { ToastContext, type ToastApi } from './toast-context';
import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react';
import { cx } from '../../lib/cx';
import { t } from '../../i18n';

export type ToastKind = 'success' | 'warning' | 'error';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}


const STYLE: Record<ToastKind, { bar: string; icon: ReactNode; label: Parameters<typeof t>[0] }> = {
  success: { bar: 'border-s-success', icon: <CheckCircle2 className="text-success" size={20} aria-hidden />, label: 'toast.success' },
  warning: { bar: 'border-s-warning', icon: <AlertTriangle className="text-warning" size={20} aria-hidden />, label: 'toast.warning' },
  error: { bar: 'border-s-danger', icon: <XCircle className="text-danger" size={20} aria-hidden />, label: 'toast.error' },
};

/** Transient messages of three kinds: success, warning, error (spec §0.5). */
export function ToastProvider({ children, durationMs = 6000 }: { children: ReactNode; durationMs?: number }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const dismiss = useCallback((id: number) => setItems((list) => list.filter((i) => i.id !== id)), []);
  const push = useCallback(
    (kind: ToastKind, message: string) => {
      seq.current += 1;
      const id = seq.current;
      setItems((list) => [...list, { id, kind, message }]);
      window.setTimeout(() => dismiss(id), durationMs);
    },
    [dismiss, durationMs],
  );

  const api = useMemo<ToastApi>(
    () => ({ success: (m) => push('success', m), warning: (m) => push('warning', m), error: (m) => push('error', m) }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-6 z-50 flex justify-center">
       <div className="flex w-full max-w-modalWidth flex-col gap-2">
        {items.map((item) => (
          <div
            key={item.id}
            role={item.kind === 'error' ? 'alert' : 'status'}
            className={cx('pointer-events-auto flex items-start gap-3 rounded-card border border-border border-s-4 bg-surface p-4', STYLE[item.kind].bar)}
          >
            {STYLE[item.kind].icon}
            <p className="flex-1 text-sm text-text">
              <span className="sr-only">{t(STYLE[item.kind].label)}: </span>
              {item.message}
            </p>
            <button type="button" aria-label={t('toast.dismiss')} onClick={() => dismiss(item.id)} className="text-textMuted hover:text-text">
              <X size={16} aria-hidden />
            </button>
          </div>
        ))}
       </div>
      </div>
    </ToastContext.Provider>
  );
}
