import { describe, expect, it } from 'vitest';
import type { ArtifactEntry, CatalogEntry, Kind, PluginEntry } from '../src/catalog/types';
import type { SearchParams } from '../src/router/router';
import { applyFacets, bodySnippet, countFacets, createSearch, highlightParts } from '../src/search/search';
import { analyzeQuery, normalizeTerm } from '../src/search/terms';

function entry(kind: Kind, name: string, description: string, extra: Partial<CatalogEntry> = {}): CatalogEntry {
  const base = {
    id: `${kind}:${name}`,
    kind,
    name,
    displayName: name,
    description,
    plugin: 'engineering-practices',
    keywords: [],
    bodyText: '',
    bodyPath: null,
    sourcePath: '',
    githubUrl: '',
    version: '1.0.0',
    ...extra,
  };
  return base as PluginEntry | ArtifactEntry;
}

const entries: CatalogEntry[] = [
  entry('plugin', 'engineering-practices', 'Skills for a TypeScript stack', { keywords: ['typescript', 'react'] }),
  entry('skill', 'postgresql-table-design', 'Use this skill when designing or reviewing a PostgreSQL-specific schema.', {
    keywords: ['sql'],
    bodyText: 'Pick primary keys, indexes and constraints.',
  }),
  entry('skill', 'react-testing-library', 'Use when writing React component tests with Vitest.', {
    bodyText: 'Render the component. A decision table lists the queries. Mock the database client.',
  }),
  entry('skill', 'mermaid-diagram', 'Create Mermaid diagrams in markdown.'),
  entry('agent', 'architecture-reviewer', 'Read-only architecture review of a change.', { plugin: 'architecture-review' }),
  entry('agent', 'spec-creator', 'Writes feature specifications before any code is written.', { plugin: 'sdd-engineering' }),
  entry('skill', 'onion-architecture', 'Which ring a file belongs to and which way imports may point.'),
];
const search = createSearch(entries);
const names = (query: string) => search(query).map((hit) => hit.entry.name);

describe('natural-language search', () => {
  it('ranks the table design skill first for a request in plain words', () => {
    expect(names('I need a skill for database tables')[0]).toBe('postgresql-table-design');
  });

  it('prefers the kind named in the query', () => {
    expect(names('an agent to review architecture')[0]).toBe('architecture-reviewer');
    expect(names('architecture skill')[0]).toBe('onion-architecture');
  });

  it('ranks a name match above a body match', () => {
    expect(names('table')[0]).toBe('postgresql-table-design');
    expect(names('decision')).toEqual(['react-testing-library']);
  });

  it('matches any word, prefixes and typos', () => {
    expect(names('write a spec before coding')[0]).toBe('spec-creator');
    expect(names('merm')[0]).toBe('mermaid-diagram');
    expect(names('postgersql')[0]).toBe('postgresql-table-design');
    expect(names('kubernetes diagrams')).toEqual(['mermaid-diagram']);
  });

  it('returns everything for an empty query and nothing for an unknown word', () => {
    expect(search('')).toHaveLength(entries.length);
    expect(names('agents').sort()).toEqual(['architecture-reviewer', 'spec-creator']);
    expect(search('xylophone')).toEqual([]);
  });
});

describe('query analysis', () => {
  it('drops stopwords and pulls out kind words', () => {
    expect(analyzeQuery('I need a skill for database tables')).toMatchObject({ terms: ['database', 'table'], kinds: ['skill'] });
  });

  it('folds word forms', () => {
    expect(['tables', 'queries', 'classes', 'planning', 'testing', 'class', 'css'].map(normalizeTerm)).toEqual([
      'table',
      'query',
      'class',
      'plan',
      'test',
      'class',
      'css',
    ]);
  });
});

describe('results', () => {
  it('highlights the words that matched, in any form', () => {
    expect(highlightParts('Design tables, not chairs', new Set(['table']))).toEqual([
      { text: 'Design ', match: false },
      { text: 'tables', match: true },
      { text: ', not chairs', match: false },
    ]);
  });

  it('shows a body excerpt only when nothing visible explains the match', () => {
    const hits = search('mock client');
    expect(bodySnippet(hits[0]!)).toContain('Mock the database client');
    expect(bodySnippet(search('mermaid')[0]!)).toBeNull();
  });

  it('counts each facet group without its own selection', () => {
    const params: SearchParams = { q: '', kinds: ['agent'], plugins: [], keywords: [] };
    const hits = search('');
    expect(applyFacets(hits, params)).toHaveLength(2);
    const facets = countFacets(hits, params);
    expect(facets.kinds).toContainEqual({ value: 'skill', count: 4 });
    expect(facets.plugins.map((option) => option.value)).toEqual(['architecture-review', 'sdd-engineering']);
  });
});
