import { z } from 'zod';

/** Common list query: `?page=1&pageSize=25&search=&sortBy=&sortDir=` plus per-endpoint filters. */
export const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(100).optional(),
  sortBy: z.string().max(40).optional(),
  sortDir: z.enum(['asc', 'desc']).optional(),
});
export type ListQuery = z.infer<typeof listQuery>;

export const isoDateParam = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD');

/**
 * Resolves the client's sort field against a whitelist (unknown fields fall back
 * to the default), so user input never reaches `orderBy` unchecked.
 */
export function orderFor<T>(
  q: ListQuery,
  allowed: Record<string, (dir: 'asc' | 'desc') => T>,
  fallback: { field: string; dir: 'asc' | 'desc' },
): T[] {
  const field = q.sortBy && allowed[q.sortBy] ? q.sortBy : fallback.field;
  const dir = q.sortBy && allowed[q.sortBy] ? (q.sortDir ?? 'asc') : fallback.dir;
  const build = allowed[field] ?? allowed[fallback.field];
  return build ? [build(dir)] : [];
}

export const pageArgs = (q: ListQuery) => ({ skip: (q.page - 1) * q.pageSize, take: q.pageSize });

export const pageOf = <T>(items: T[], total: number, q: ListQuery) => ({ items, total, page: q.page, pageSize: q.pageSize });
