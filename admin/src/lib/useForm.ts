import { useCallback, useRef, useState, type FormEvent } from 'react';

type Rules<V> = { [K in keyof V]?: (value: V[K], values: V) => string | null };
type Errors<V> = Partial<Record<keyof V, string>>;

/**
 * Minimal form state used by every admin form (spec §0.9-2):
 *  - validates a field when it loses focus (and live afterwards),
 *  - validates everything on submit,
 *  - exposes `submitting` so the submit button is disabled during the request.
 */
export function useForm<V extends Record<string, unknown>>(initial: V, rules: Rules<V>) {
  const [values, setValues] = useState<V>(initial);
  const [errors, setErrors] = useState<Errors<V>>({});
  const [touched, setTouched] = useState<Partial<Record<keyof V, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);

  const validateField = useCallback(
    <K extends keyof V>(name: K, current: V): string | undefined => {
      const rule = rules[name];
      return rule ? (rule(current[name], current) ?? undefined) : undefined;
    },
    [rules],
  );

  const setValue = useCallback(
    <K extends keyof V>(name: K, value: V[K]) => {
      setValues((prev) => {
        const next = { ...prev, [name]: value };
        if (touched[name]) setErrors((e) => ({ ...e, [name]: validateField(name, next) }));
        return next;
      });
    },
    [touched, validateField],
  );

  const blur = useCallback(
    (name: keyof V) => {
      setTouched((prev) => ({ ...prev, [name]: true }));
      setErrors((e) => ({ ...e, [name]: validateField(name, values) }));
    },
    [validateField, values],
  );

  const validateAll = useCallback((): boolean => {
    const next: Errors<V> = {};
    const allTouched: Partial<Record<keyof V, boolean>> = {};
    (Object.keys(values) as (keyof V)[]).forEach((name) => {
      allTouched[name] = true;
      const error = validateField(name, values);
      if (error) next[name] = error;
    });
    setErrors(next);
    setTouched(allTouched);
    return Object.keys(next).length === 0;
  }, [validateField, values]);

  const handleSubmit = useCallback(
    (onValid: (values: V) => Promise<void> | void) => async (event?: FormEvent) => {
      event?.preventDefault();
      if (inFlight.current) return;
      if (!validateAll()) return;
      inFlight.current = true;
      setSubmitting(true);
      try {
        await onValid(values);
      } finally {
        inFlight.current = false;
        setSubmitting(false);
      }
    },
    [validateAll, values],
  );

  const reset = useCallback((next: V) => {
    setValues(next);
    setErrors({});
    setTouched({});
  }, []);

  const setFieldError = useCallback((name: keyof V, message: string) => {
    setErrors((e) => ({ ...e, [name]: message }));
  }, []);

  return { values, errors, setValue, blur, handleSubmit, submitting, reset, setFieldError };
}
