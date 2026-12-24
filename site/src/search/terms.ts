import type { Kind } from '../catalog/types';

/** Words that carry no meaning in a request such as "I need something to help me with ...". */
const STOPWORDS = new Set(
  (
    'a about add after all also am an and any are as at be been before but by can could create did do does doing ' +
    'during each every find for from get give had has have having help helps how i if in into is it its just let ' +
    'like looking make makes me more most my need needs no not of on one or our out please should show so some ' +
    'someone something such take tell than that the their them then there these they thing things this those to ' +
    'too up us use used useful uses using want wants was way we were what when where which while who why will ' +
    'with work works would you your'
  ).split(' '),
);

/** Words that name a kind: they prefer that kind instead of being searched for. */
const KIND_WORDS: Record<string, Kind> = {
  plugin: 'plugin',
  skill: 'skill',
  agent: 'agent',
  subagent: 'agent',
  command: 'command',
  hook: 'hook',
  mcp: 'mcp',
};

/** Different words for the same thing. Expansions rank below the words people typed. */
const SYNONYMS: Record<string, string[]> = {
  database: ['postgresql', 'sql', 'schema'],
  db: ['database', 'postgresql', 'sql'],
  sql: ['database', 'postgresql'],
  postgre: ['postgresql'],
  postgres: ['postgresql'],
  pg: ['postgresql'],
  table: ['schema'],
  ui: ['frontend', 'react', 'component'],
  frontend: ['react', 'ui'],
  backend: ['api', 'server'],
  requirement: ['spec'],
  specification: ['spec'],
  diagram: ['mermaid'],
  chart: ['mermaid', 'diagram'],
  validate: ['validation', 'zod', 'schema'],
  validation: ['zod', 'schema'],
  vulnerability: ['security'],
  docs: ['documentation'],
  doc: ['documentation'],
  ts: ['typescript'],
};

const tokenize = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Folds plural and -ing forms together so that "tables" finds "table". Applied to documents and queries alike. */
export function normalizeTerm(raw: string): string {
  let term = raw.toLowerCase();
  if (term.length > 4 && term.endsWith('ies')) term = `${term.slice(0, -3)}y`;
  else if (term.length > 4 && /(?:ss|sh|ch|x|z)es$/.test(term)) term = term.slice(0, -2);
  else if (term.length > 3 && /[^sui]s$/.test(term)) term = term.slice(0, -1);
  if (term.length > 6 && term.endsWith('ing')) {
    term = term.slice(0, -3).replace(/([bdgmnprt])\1$/, '$1');
  }
  return term;
}

export const isStopword = (term: string): boolean => STOPWORDS.has(term.toLowerCase());

export interface AnalyzedQuery {
  terms: string[];
  expansions: string[];
  kinds: Kind[];
}

export function analyzeQuery(query: string): AnalyzedQuery {
  const words = tokenize(query).filter((word) => !isStopword(word));
  const terms = new Set<string>();
  const kinds = new Set<Kind>();
  for (const word of words) {
    const term = normalizeTerm(word);
    const kind = KIND_WORDS[term];
    if (kind) kinds.add(kind);
    else terms.add(term);
  }
  const expansions = new Set([...terms].flatMap((term) => SYNONYMS[term] ?? []).map(normalizeTerm));
  return { terms: [...terms], expansions: [...expansions].filter((term) => !terms.has(term)), kinds: [...kinds] };
}
