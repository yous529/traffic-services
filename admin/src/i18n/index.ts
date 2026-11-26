import ar from './ar.json';

type Dict = typeof ar;

/** Dotted paths to every string leaf in ar.json, e.g. `nav.dashboard`. */
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type TKey = Leaves<Dict>;
export type TVars = Record<string, string | number>;

function lookup(key: string): string {
  let node: unknown = ar;
  for (const part of key.split('.')) {
    if (node && typeof node === 'object' && part in node) {
      node = (node as Record<string, unknown>)[part];
    } else {
      return key;
    }
  }
  return typeof node === 'string' ? node : key;
}

/** Translate a key and substitute `{var}` placeholders. */
export function t(key: TKey, vars?: TVars): string {
  const template = lookup(key);
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

/** For keys built from enum values (`enums.requestStatus.${status}`), still type-checked. */
export function tk<K extends TKey>(key: K, vars?: TVars): string {
  return t(key, vars);
}
