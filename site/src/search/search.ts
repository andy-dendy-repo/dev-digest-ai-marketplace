import MiniSearch from 'minisearch';
import type { CatalogEntry, Kind } from '../catalog/types';
import type { SearchParams } from '../router/router';
import { analyzeQuery, isStopword, normalizeTerm } from './terms';

const FIELD_BOOST = { name: 8, keywords: 5, description: 3, body: 1 };
const KIND_BOOST = 2;
const EXPANSION_BOOST = 0.35;
/** Hits far below the best one share only an incidental word with the query. */
const RELATIVE_CUTOFF = 0.06;
const SNIPPET_LENGTH = 180;

export interface Hit {
  entry: CatalogEntry;
  /** Normalised words that matched, for highlighting. */
  terms: ReadonlySet<string>;
}

export type SearchEngine = (query: string) => Hit[];

const NO_TERMS: ReadonlySet<string> = new Set();

export function createSearch(entries: CatalogEntry[]): SearchEngine {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const index = new MiniSearch({
    fields: Object.keys(FIELD_BOOST),
    processTerm: (term) => (isStopword(term) ? null : normalizeTerm(term)),
  });
  index.addAll(
    entries.map((entry) => ({
      id: entry.id,
      name: entry.displayName === entry.name ? entry.name : `${entry.name} ${entry.displayName}`,
      keywords: entry.keywords.join(' '),
      description: entry.description,
      body: entry.bodyText,
    })),
  );

  return (query) => {
    const { terms, expansions, kinds } = analyzeQuery(query);
    if (terms.length === 0) {
      const all = kinds.length > 0 ? entries.filter((entry) => kinds.includes(entry.kind)) : entries;
      return all.map((entry) => ({ entry, terms: NO_TERMS }));
    }
    const expanded = new Set(expansions);
    const results = index.search([...terms, ...expansions].join(' '), {
      combineWith: 'OR',
      processTerm: (term) => term,
      boost: FIELD_BOOST,
      boostTerm: (term) => (expanded.has(term) ? EXPANSION_BOOST : 1),
      prefix: (term) => term.length >= 2 && !expanded.has(term),
      fuzzy: (term) => (term.length >= 5 && !expanded.has(term) ? 0.2 : false),
      maxFuzzy: 2,
      weights: { prefix: 0.6, fuzzy: 0.25 },
      boostDocument: (id) => (kinds.includes(byId.get(id as string)?.kind as Kind) ? KIND_BOOST : 1),
    });
    const best = results[0]?.score ?? 0;
    return results
      .filter((result) => result.score >= best * RELATIVE_CUTOFF)
      .flatMap((result) => {
        const entry = byId.get(result.id as string);
        return entry ? [{ entry, terms: new Set(result.terms) }] : [];
      });
  };
}

// -------------------------------------------------------------------- facets

export interface FacetOption<T extends string = string> {
  value: T;
  count: number;
}

export interface Facets {
  kinds: FacetOption<Kind>[];
  plugins: FacetOption[];
  keywords: FacetOption[];
}

type Group = 'kinds' | 'plugins' | 'keywords';

const groupValues: Record<Group, (entry: CatalogEntry) => readonly string[]> = {
  kinds: (entry) => [entry.kind],
  plugins: (entry) => [entry.plugin],
  keywords: (entry) => entry.keywords,
};

function matches(entry: CatalogEntry, params: SearchParams, ignored?: Group): boolean {
  return (Object.keys(groupValues) as Group[]).every((group) => {
    const selected: readonly string[] = params[group];
    return group === ignored || selected.length === 0 || groupValues[group](entry).some((value) => selected.includes(value));
  });
}

export const applyFacets = (hits: Hit[], params: SearchParams): Hit[] =>
  hits.filter((hit) => matches(hit.entry, params));

/** Counts each option as if its own group had no selection, so the numbers say what a click would add. */
export function countFacets(hits: Hit[], params: SearchParams): Facets {
  const count = (group: Group): FacetOption[] => {
    const totals = new Map<string, number>(params[group].map((value) => [value, 0]));
    for (const { entry } of hits) {
      if (!matches(entry, params, group)) continue;
      for (const value of groupValues[group](entry)) totals.set(value, (totals.get(value) ?? 0) + 1);
    }
    return [...totals]
      .map(([value, total]) => ({ value, count: total }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  };
  return { kinds: count('kinds') as FacetOption<Kind>[], plugins: count('plugins'), keywords: count('keywords') };
}

// ---------------------------------------------------------------- highlighting

export interface TextPart {
  text: string;
  match: boolean;
}

/** Splits text into matching and other parts, comparing words the way the index does. */
export function highlightParts(text: string, terms: ReadonlySet<string>): TextPart[] {
  if (terms.size === 0) return [{ text, match: false }];
  const parts: TextPart[] = [];
  for (const piece of text.split(/([\p{L}\p{N}]+)/u)) {
    if (!piece) continue;
    const match = terms.has(normalizeTerm(piece));
    const last = parts.at(-1);
    if (last && last.match === match) last.text += piece;
    else parts.push({ text: piece, match });
  }
  return parts;
}

/** A body excerpt around the first match, for hits whose name and description show no reason to match. */
export function bodySnippet({ entry, terms }: Hit): string | null {
  const shown = `${entry.displayName} ${entry.description} ${entry.keywords.join(' ')}`;
  if (terms.size === 0 || highlightParts(shown, terms).some((part) => part.match)) return null;
  let offset = 0;
  for (const part of highlightParts(entry.bodyText, terms)) {
    if (part.match) {
      const start = entry.bodyText.lastIndexOf(' ', Math.max(0, offset - SNIPPET_LENGTH / 3)) + 1;
      const end = entry.bodyText.indexOf(' ', start + SNIPPET_LENGTH);
      const text = entry.bodyText.slice(start, end === -1 ? undefined : end);
      return `${start > 0 ? '… ' : ''}${text}${end === -1 ? '' : ' …'}`;
    }
    offset += part.text.length;
  }
  return null;
}
