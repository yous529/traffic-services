import { useEffect, useState } from 'react';
import { PAGE_SIZE, type ListParams, type SortDirection } from '../../domain/models';

/** List state for server-side tables: search (debounced), filters, sort, page of 25. */
export function useListState(initialFilters: Record<string, string> = {}) {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>(initialFilters);
  const [sortBy, setSortBy] = useState<string | undefined>();
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  const setFilter = (key: string, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const toggleSort = (key: string) => {
    if (sortBy === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const clear = () => {
    setSearchInput('');
    setSearch('');
    setFilters(initialFilters);
    setPage(1);
  };

  const params: ListParams = {
    page,
    pageSize: PAGE_SIZE,
    ...(search ? { search } : {}),
    ...(sortBy ? { sortBy, sortDir } : {}),
    filters: Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
  };

  const isFiltered = Boolean(search) || Object.entries(filters).some(([k, v]) => v && v !== (initialFilters[k] ?? ''));

  return { searchInput, setSearchInput, filters, setFilter, sortBy, sortDir, toggleSort, page, setPage, params, isFiltered, clear };
}

export type ListState = ReturnType<typeof useListState>;
