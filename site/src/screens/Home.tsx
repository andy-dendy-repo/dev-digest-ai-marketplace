import { useState } from 'react';
import { useCatalog } from '../catalog/CatalogContext';
import { pluginsOf, releasesOf } from '../catalog/derive';
import { KINDS } from '../catalog/types';
import { Command } from '../components/Command';
import { KindIcon, SearchIcon } from '../components/icons';
import { PluginCard } from '../components/PluginCard';
import { ReleaseList } from '../components/ReleaseList';
import { en } from '../i18n/en';
import { Link } from '../router/Link';
import { formatRoute, navigate, searchHref } from '../router/router';

const RECENT_RELEASES = 4;

export function Home() {
  const { index } = useCatalog();
  const [query, setQuery] = useState('');
  const plugins = pluginsOf(index);
  const releases = releasesOf(index).slice(0, RECENT_RELEASES);
  const counts = KINDS.map((kind) => ({ kind, count: index.entries.filter((entry) => entry.kind === kind).length }));

  return (
    <div className="page">
      <section className="hero">
        <h1>{en.home.title}</h1>
        <p className="lead">{en.home.lead}</p>
        <form
          role="search"
          className="hero-search"
          onSubmit={(event) => {
            event.preventDefault();
            navigate(searchHref({ q: query.trim() }));
          }}
        >
          <SearchIcon size={20} />
          <input
            type="search"
            aria-label={en.home.searchLabel}
            placeholder={en.home.searchPlaceholder}
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button type="submit" className="button primary">
            {en.home.searchButton}
          </button>
        </form>
        <p className="examples">
          <span>{en.home.examplesLabel}</span>
          {en.home.examples.map((example) => (
            <Link key={example} href={searchHref({ q: example })}>
              {example}
            </Link>
          ))}
        </p>
        <ul className="stats">
          {counts
            .filter(({ count }) => count > 0)
            .map(({ kind, count }) => (
              <li key={kind}>
                <Link href={searchHref({ kinds: [kind] })}>
                  <KindIcon kind={kind} />
                  {en.kind.count(kind, count)}
                </Link>
              </li>
            ))}
        </ul>
      </section>

      <section>
        <h2>{en.home.plugins}</h2>
        {plugins.length === 0 ? (
          <p className="muted">{en.home.empty}</p>
        ) : (
          <div className="plugin-grid">
            {plugins.map((plugin) => (
              <PluginCard key={plugin.id} plugin={plugin} />
            ))}
          </div>
        )}
      </section>

      <section className="add-marketplace">
        <h2>{en.home.addTitle}</h2>
        <div>
          <Command text={index.channels.latest.addCommand} />
          <Link href={formatRoute({ name: 'gettingStarted' })}>{en.nav.gettingStarted}</Link>
        </div>
      </section>

      {releases.length > 0 && (
        <section>
          <div className="section-head">
            <h2>{en.home.whatsNew}</h2>
            <Link href={formatRoute({ name: 'whatsNew' })}>{en.home.allReleases}</Link>
          </div>
          <ReleaseList releases={releases} />
        </section>
      )}
    </div>
  );
}
