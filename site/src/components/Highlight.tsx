import { highlightParts } from '../search/search';

export function Highlight({ text, terms }: { text: string; terms: ReadonlySet<string> }) {
  return highlightParts(text, terms).map((part, index) => (part.match ? <mark key={index}>{part.text}</mark> : part.text));
}
