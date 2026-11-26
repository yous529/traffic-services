import { useEffect, useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { t } from '../../i18n';
import { cx } from '../../lib/cx';
import { fullName } from '../../lib/format';
import { useRepositories } from '../../data';
import type { Permission } from '../../domain/enums';
import { controlClass } from '../../components/ui/controlClass';
import { FailureState, LoadingRegion, SkeletonBlock } from '../../components/ui/states';
import { StatusBadge } from '../../components/ui/StatusBadge';

interface Hit {
  key: string;
  title: string;
  subtitle: string;
  to: string;
  badge: React.ReactNode;
}

/** Top-bar search across licence requests, account requests and issued licences. */
export function GlobalSearch({ permissions }: { permissions: Permission[] }) {
  const repos = useRepositories();
  const navigate = useNavigate();
  const listId = useId();
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handle = window.setTimeout(() => setQuery(input.trim()), 300);
    return () => window.clearTimeout(handle);
  }, [input]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const can = (p: Permission) => permissions.includes(p);
  const params = { page: 1, pageSize: 5, search: query };
  const results = useQuery({
    queryKey: ['globalSearch', query, permissions],
    enabled: query.length >= 3,
    queryFn: async () => {
      const [requests, accounts, documents] = await Promise.all([
        can('manage_license_requests') ? repos.licenseRequests.list(params) : null,
        can('manage_accounts') ? repos.users.listAccountRequests(params) : null,
        can('manage_issuance') ? repos.documents.listIssued(params) : null,
      ]);
      const groups: { label: string; hits: Hit[] }[] = [];
      if (requests?.items.length)
        groups.push({
          label: t('topbar.groupRequests'),
          hits: requests.items.map((r) => ({ key: r.id, title: `${r.requestNo} — ${fullName(r.citizen.name)}`, subtitle: t(`enums.requestType.${r.type}`), to: `/licenses?id=${r.id}`, badge: <StatusBadge kind="request" value={r.status} /> })),
        });
      if (accounts?.items.length)
        groups.push({
          label: t('topbar.groupAccounts'),
          hits: accounts.items.map((a) => ({ key: a.id, title: fullName(a.name), subtitle: a.nationalId, to: `/accounts?id=${a.id}`, badge: <StatusBadge kind="account" value={a.status} /> })),
        });
      if (documents?.items.length)
        groups.push({
          label: t('topbar.groupDocuments'),
          hits: documents.items.map((d) => ({ key: d.id, title: `${d.licenseNo} — ${fullName(d.citizen.name)}`, subtitle: d.citizen.nationalId, to: `/issuance?tab=issued&id=${d.id}`, badge: <StatusBadge kind="document" value={d.status} /> })),
        });
      return groups;
    },
  });

  const go = (to: string) => {
    setOpen(false);
    setInput('');
    navigate(to);
  };

  return (
    <div ref={boxRef} className="relative w-full max-w-drawerWidth">
      <Search size={18} aria-hidden className="pointer-events-none absolute inset-y-0 start-3 my-auto text-textMuted" />
      <input
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={t('topbar.searchLabel')}
        placeholder={t('topbar.searchPlaceholder')}
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        className={cx(controlClass(false), 'ps-12')}
      />
      {open && input.trim().length > 0 && (
        <div id={listId} className="absolute inset-x-0 top-full z-40 mt-2 max-h-previewMaxHeight overflow-y-auto rounded-card border border-border bg-surface p-2">
          {input.trim().length < 3 ? (
            <p className="p-3 text-sm text-textMuted">{t('topbar.searchMin')}</p>
          ) : results.isPending || query !== input.trim() ? (
            <LoadingRegion>
              <div className="flex flex-col gap-2 p-2">
                <SkeletonBlock className="h-8" />
                <SkeletonBlock className="h-8" />
              </div>
            </LoadingRegion>
          ) : results.isError ? (
            <FailureState error={results.error} onRetry={() => void results.refetch()} />
          ) : results.data.length === 0 ? (
            <p className="p-3 text-sm text-textMuted">{t('topbar.searchEmpty', { query })}</p>
          ) : (
            results.data.map((group) => (
              <div key={group.label} className="py-1">
                <p className="px-3 py-1 text-xs font-semibold text-textMuted">{group.label}</p>
                <ul>
                  {group.hits.map((hit) => (
                    <li key={hit.key}>
                      <button type="button" onClick={() => go(hit.to)} className="flex w-full items-center justify-between gap-3 rounded-field px-3 py-2 text-start hover:bg-primary/14">
                        <span className="flex flex-col">
                          <span className="text-sm font-medium text-text">{hit.title}</span>
                          <span className="text-xs text-textMuted">{hit.subtitle}</span>
                        </span>
                        {hit.badge}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
