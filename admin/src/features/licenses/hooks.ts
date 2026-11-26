import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { errorMessage, useInvalidateAll } from '../../lib/queries';
import { useRepositories } from '../../data';
import type { FileType } from '../../domain/enums';
import type { Settings } from '../../domain/models';
import { useToast } from '../../components/ui/toast-context';

/** Validity rule for a document type, in days (spec §0.8), or null when none applies. */
export function validityDays(type: FileType, settings: Settings): number | null {
  if (type === 'BIRTH_CERT') return settings.birthCertValidityDays;
  if (type === 'CRIMINAL_RECORD_CERT') return settings.criminalCertValidityDays;
  return null;
}

/** Settings are needed for validity rules in the drawer. */
export function useSettings() {
  const { settings } = useRepositories();
  return useQuery({ queryKey: ['settings'], queryFn: () => settings.get(), staleTime: 60_000 });
}

export function useRequestMutation<T>(fn: () => Promise<T>, onDone: (value: T) => void) {
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const [busy, setBusy] = useState(false);
  const mutation = useMutation({
    mutationFn: fn,
    onMutate: () => setBusy(true),
    onSettled: () => setBusy(false),
    onSuccess: (value) => {
      onDone(value);
      void invalidate();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return { run: () => mutation.mutate(), busy };
}
