import { cx } from '../../lib/cx';

export const controlClass = (invalid: boolean) =>
  cx(
    'h-controlHeight w-full rounded-field border bg-surface px-3 text-base text-text placeholder:text-textMuted',
    'focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-primary disabled:bg-bg disabled:text-textMuted',
    invalid ? 'border-danger' : 'border-border',
  );
