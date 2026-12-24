import { useMemo } from 'react';
import { en } from '../i18n/en';
import { Link } from '../router/Link';
import { entryHref } from '../router/router';
import { bodySnippet, type Hit } from '../search/search';
import { Highlight } from './Highlight';
import { KindIcon } from './icons';

const MAX_KEYWORDS = 6;

export function HitCard({ hit }: { hit: Hit }) {
  const { entry, terms } = hit;
  const snippet = useMemo(() => bodySnippet(hit), [hit]);
  const description = entry.description || (entry.kind === 'plugin' ? '' : en.artifact.noDescription[entry.kind]);
  return (
    <article className="card hit-card">
      <header>
        <KindIcon kind={entry.kind} />
        <h2>
          <Link href={entryHref(entry)}>
            <Highlight text={entry.displayName} terms={terms} />
          </Link>
        </h2>
        <span className="hit-origin">
          {en.kind.one[entry.kind]}
          {entry.kind !== 'plugin' && ` ${en.search.inPlugin} ${entry.plugin}`}
        </span>
      </header>
      {description && (
        <p className="clamp">
          <Highlight text={description} terms={terms} />
        </p>
      )}
      {snippet && (
        <p className="snippet">
          <Highlight text={snippet} terms={terms} />
        </p>
      )}
      {entry.keywords.length > 0 && (
        <ul className="tags">
          {entry.keywords.slice(0, MAX_KEYWORDS).map((keyword) => (
            <li key={keyword}>
              <Highlight text={keyword} terms={terms} />
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
