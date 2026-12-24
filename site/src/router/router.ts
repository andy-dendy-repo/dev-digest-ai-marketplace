import { useSyncExternalStore } from 'react';
import { KINDS, type ArtifactKind, type Kind } from '../catalog/types';

export const PLUGIN_TABS = ['readme', 'changelog', 'compatibility'] as const;
export type PluginTab = (typeof PLUGIN_TABS)[number];

export interface SearchParams {
  q: string;
  kinds: Kind[];
  plugins: string[];
  keywords: string[];
}

export type Route =
  | { name: 'home' }
  | ({ name: 'search' } & SearchParams)
  | { name: 'plugin'; plugin: string; tab: PluginTab }
  | { name: 'artifact'; kind: ArtifactKind; plugin: string; item: string }
  | { name: 'whatsNew' }
  | { name: 'gettingStarted' }
  | { name: 'notFound' };

const isKind = (value: string): value is Kind => (KINDS as readonly string[]).includes(value);

export function parseHash(hash: string): Route {
  const [path = '', query = ''] = hash.replace(/^#/, '').split(/\?(.*)/s, 2);
  const params = new URLSearchParams(query);
  let segments: string[];
  try {
    segments = path.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return { name: 'notFound' };
  }
  const [first, second, third, fourth] = segments;

  if (segments.length === 0) return { name: 'home' };
  if (segments.length === 1 && first === 'search') {
    return {
      name: 'search',
      q: params.get('q') ?? '',
      kinds: params.getAll('kind').filter(isKind),
      plugins: params.getAll('plugin'),
      keywords: params.getAll('keyword'),
    };
  }
  if (segments.length === 1 && first === 'whats-new') return { name: 'whatsNew' };
  if (segments.length === 1 && first === 'getting-started') return { name: 'gettingStarted' };
  if (segments.length === 2 && first === 'plugin' && second) {
    const tab = PLUGIN_TABS.find((name) => name === params.get('tab')) ?? 'readme';
    return { name: 'plugin', plugin: second, tab };
  }
  if (segments.length === 4 && first === 'artifact' && second && third && fourth) {
    if (isKind(second) && second !== 'plugin') return { name: 'artifact', kind: second, plugin: third, item: fourth };
  }
  return { name: 'notFound' };
}

export function formatRoute(route: Exclude<Route, { name: 'notFound' }>): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'whatsNew':
      return '#/whats-new';
    case 'gettingStarted':
      return '#/getting-started';
    case 'plugin': {
      const tab = route.tab === 'readme' ? '' : `?tab=${route.tab}`;
      return `#/plugin/${encodeURIComponent(route.plugin)}${tab}`;
    }
    case 'artifact':
      return `#/${['artifact', route.kind, route.plugin, route.item].map(encodeURIComponent).join('/')}`;
    case 'search': {
      const params = new URLSearchParams();
      if (route.q) params.set('q', route.q);
      for (const kind of route.kinds) params.append('kind', kind);
      for (const plugin of route.plugins) params.append('plugin', plugin);
      for (const keyword of route.keywords) params.append('keyword', keyword);
      const query = params.toString();
      return query ? `#/search?${query}` : '#/search';
    }
  }
}

export const searchHref = (params: Partial<SearchParams> = {}): string =>
  formatRoute({ name: 'search', q: '', kinds: [], plugins: [], keywords: [], ...params });

export const pluginHref = (plugin: string, tab: PluginTab = 'readme'): string =>
  formatRoute({ name: 'plugin', plugin, tab });

export const entryHref = (entry: { kind: Kind; plugin: string; name: string }): string =>
  entry.kind === 'plugin'
    ? pluginHref(entry.plugin)
    : formatRoute({ name: 'artifact', kind: entry.kind, plugin: entry.plugin, item: entry.name });

// ---------------------------------------------------------------- navigation

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Scroll offsets of pages left through a link, so Back returns to the same place. */
const scrollOffsets = new Map<string, number>();
let restoreScroll = false;

export function navigate(href: string, options: { replace?: boolean } = {}): void {
  restoreScroll = false;
  if (options.replace) history.replaceState(null, '', href);
  else if (href !== location.hash) {
    scrollOffsets.set(location.hash, window.scrollY);
    history.pushState(null, '', href);
  }
  notify();
}

/** Where a newly shown page should be scrolled to: the saved offset after Back or Forward, otherwise the top. */
export const targetScroll = (): number => (restoreScroll ? (scrollOffsets.get(location.hash) ?? 0) : 0);

function subscribe(listener: () => void): () => void {
  const onTraverse = () => {
    restoreScroll = true;
    listener();
  };
  listeners.add(listener);
  window.addEventListener('popstate', onTraverse);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', onTraverse);
  };
}

export const useHash = (): string => useSyncExternalStore(subscribe, () => location.hash);
