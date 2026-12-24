import { useEffect, useState } from 'react';
import type { CatalogIndex } from './types';

const CATALOG_URL = `${import.meta.env.BASE_URL}catalog/`;

async function get(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(CATALOG_URL + path, init);
  // Some static servers answer unknown paths with index.html and status 200.
  const isHtml = response.headers.get('content-type')?.includes('text/html');
  if (!response.ok || isHtml) throw new Error(`${path}: ${response.status}`);
  return response;
}

export type Loadable<T> = { status: 'loading' } | { status: 'error'; retry: () => void } | { status: 'ready'; data: T };

/** Runs `load` whenever `key` changes; `retry` runs it again. */
function useLoadable<T>(key: string, load: () => Promise<T>): Loadable<T> {
  const [attempt, setAttempt] = useState(0);
  const token = `${key}#${attempt}`;
  const [settled, setSettled] = useState<{ token: string; result: Loadable<T> } | null>(null);

  useEffect(() => {
    let active = true;
    const settle = (result: Loadable<T>) => {
      if (active) setSettled({ token, result });
    };
    load().then(
      (data) => settle({ status: 'ready', data }),
      () => settle({ status: 'error', retry: () => setAttempt((n) => n + 1) }),
    );
    return () => {
      active = false;
    };
    // `load` is a new closure on every render; `token` already identifies the request.
  }, [token]);

  return settled?.token === token ? settled.result : { status: 'loading' };
}

export function useCatalogIndex(): Loadable<CatalogIndex> {
  return useLoadable('index', async () => {
    const index = (await (await get('index.json', { cache: 'no-cache' })).json()) as CatalogIndex;
    if (!Array.isArray(index.entries)) throw new Error('index.json has no entries');
    return index;
  });
}

const bodies = new Map<string, string>();

/** Loads a markdown body once per page view; the commit in the URL keeps caches honest. */
export function useBody(path: string, commit: string | null): Loadable<string> {
  return useLoadable(path, async () => {
    const cached = bodies.get(path);
    if (cached !== undefined) return cached;
    const text = await (await get(commit ? `${path}?v=${commit.slice(0, 12)}` : path)).text();
    bodies.set(path, text);
    return text;
  });
}
