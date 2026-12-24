import type { ArtifactEntry, CatalogEntry, CatalogIndex, PluginEntry, Release } from './types';

export interface PluginRelease extends Release {
  plugin: string;
}

export const isPlugin = (entry: CatalogEntry): entry is PluginEntry => entry.kind === 'plugin';

export const pluginsOf = (index: CatalogIndex): PluginEntry[] => index.entries.filter(isPlugin);

export const findPlugin = (index: CatalogIndex, name: string): PluginEntry | undefined =>
  pluginsOf(index).find((plugin) => plugin.name === name);

export const artifactsOf = (index: CatalogIndex, plugin: string): ArtifactEntry[] =>
  index.entries.filter((entry): entry is ArtifactEntry => !isPlugin(entry) && entry.plugin === plugin);

export function compareVersions(a: string, b: string): number {
  const [coreA = '', preA] = a.split('-', 2);
  const [coreB = '', preB] = b.split('-', 2);
  const partsA = coreA.split('.').map(Number);
  const partsB = coreB.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    const difference = (partsA[i] ?? 0) - (partsB[i] ?? 0);
    if (difference !== 0) return difference;
  }
  if (preA === preB) return 0;
  if (!preA) return 1;
  if (!preB) return -1;
  return preA.localeCompare(preB, 'en', { numeric: true });
}

/** Every release of every plugin, newest first; undated releases go last. */
export function releasesOf(index: CatalogIndex): PluginRelease[] {
  return pluginsOf(index)
    .flatMap((plugin) => plugin.changelog.map((release) => ({ ...release, plugin: plugin.name })))
    .sort(
      (a, b) =>
        (b.date ?? '').localeCompare(a.date ?? '') ||
        compareVersions(b.version, a.version) ||
        a.plugin.localeCompare(b.plugin),
    );
}

export interface GraphRow {
  name: string;
  role: 'dependent' | 'self' | 'dependency';
  known: boolean;
}

export interface GraphEdge {
  from: string;
  to: string;
  range: string | null;
}

/** Direct dependents, the plugin itself, then everything it pulls in, in breadth-first order. */
export function dependencyGraph(plugins: PluginEntry[], self: PluginEntry): { rows: GraphRow[]; edges: GraphEdge[] } {
  const byName = new Map(plugins.map((plugin) => [plugin.name, plugin]));
  const edges: GraphEdge[] = [];
  const reached = new Set([self.name]);
  for (const name of reached) {
    for (const dependency of byName.get(name)?.dependencies ?? []) {
      edges.push({ from: name, to: dependency.name, range: dependency.range });
      reached.add(dependency.name);
    }
  }
  const dependents = plugins.filter(
    (plugin) => !reached.has(plugin.name) && plugin.dependencies.some((dependency) => dependency.name === self.name),
  );
  for (const plugin of dependents) {
    const range = plugin.dependencies.find((dependency) => dependency.name === self.name)?.range ?? null;
    edges.push({ from: plugin.name, to: self.name, range });
  }
  const rows: GraphRow[] = [
    ...dependents.map((plugin): GraphRow => ({ name: plugin.name, role: 'dependent', known: true })),
    ...[...reached].map((name): GraphRow => ({
      name,
      role: name === self.name ? 'self' : 'dependency',
      known: byName.has(name),
    })),
  ];
  return { rows, edges };
}
