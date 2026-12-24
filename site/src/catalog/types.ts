export const KINDS = ['plugin', 'skill', 'agent', 'command', 'hook', 'mcp'] as const;
export type Kind = (typeof KINDS)[number];
export type ArtifactKind = Exclude<Kind, 'plugin'>;

export interface Dependency {
  name: string;
  range: string | null;
}

export interface Release {
  version: string;
  date: string | null;
  body: string;
}

interface BaseEntry {
  id: string;
  name: string;
  displayName: string;
  description: string;
  plugin: string;
  keywords: string[];
  bodyText: string;
  bodyPath: string | null;
  sourcePath: string;
  githubUrl: string;
  version: string | null;
}

export interface PluginEntry extends BaseEntry {
  kind: 'plugin';
  author: string | null;
  stableVersion: string | null;
  installCommand: string;
  stableInstallCommand: string | null;
  components: Record<ArtifactKind, number>;
  dependencies: Dependency[];
  changelog: Release[];
  /** Path of the lazily loaded COMPATIBILITY.md body. */
  compatibility: string | null;
}

export interface ArtifactEntry extends BaseEntry {
  kind: ArtifactKind;
  /** Skills, agents, commands. Null means people cannot call it directly. */
  invocation?: string | null;
  argumentHint?: string | null;
  manualOnly?: boolean;
  model?: string | null;
  tools?: string[];
  /** Hooks. */
  event?: string;
  matcher?: string | null;
  /** MCP servers. */
  transport?: string;
}

export type CatalogEntry = PluginEntry | ArtifactEntry;

export interface Channel {
  marketplace: string;
  addCommand: string;
}

export interface CatalogIndex {
  generatedAt: string;
  commit: string | null;
  marketplace: { name: string; repo: string };
  channels: { latest: Channel; stable: Channel | null };
  entries: CatalogEntry[];
}
