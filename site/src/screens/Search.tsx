import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useCatalog } from '../catalog/CatalogContext';
import { FacetGroup } from '../components/FacetGroup';
import { HitCard } from '../components/HitCard';
import { CloseIcon, SearchIcon } from '../components/icons';
import { StateMessage } from '../components/StateMessage';
import { en } from '../i18n/en';
import { Link } from '../router/Link';
import { navigate, searchHref, type SearchParams } from '../router/router';
import { applyFacets, countFacets } from '../search/search';

/** Browsers limit how often a page may rewrite its URL, so typing updates it in pauses. */
const URL_DELAY_MS = 200;

const NO_FILTERS = { kinds: [], plugins: [], keywords: [] };

export function Search({ q, kinds, plugins, keywords }: SearchParams) {
  const { engine } = useCatalog();
  const [draft, setDraft] = useState(q);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const written = useRef(q);
  const input = useRef<HTMLInputElement>(null);
  const filters = { kinds, plugins, keywords };

  // The URL also changes from outside (Back, a link, the palette); then the field follows it.
  useEffect(() => {
    if (q === written.current) return;
    written.current = q;
    setDraft(q);
  }, [q]);

  useEffect(() => {
    if (draft === written.current) return;
    const timer = setTimeout(() => {
      written.current = draft;
      navigate(searchHref({ q: draft, kinds, plugins, keywords }), { replace: true });
    }, URL_DELAY_MS);
    return () => clearTimeout(timer);
  });

  const query = useDeferredValue(draft);
  const hits = useMemo(() => engine(query), [engine, query]);
  const params: SearchParams = { q: query, ...filters };
  const shown = applyFacets(hits, params);
  const facets = countFacets(hits, params);
  const active = kinds.length + plugins.length + keywords.length;

  const setFilters = (change: Partial<SearchParams>) => {
    written.current = draft;
    navigate(searchHref({ q: draft, ...filters, ...change }), { replace: true });
  };
  const summary = query.trim() ? en.search.resultsFor(shown.length, query.trim()) : en.search.results(shown.length);

  return (
    <div className="page search-page">
      <h1 className="visually-hidden">{en.search.title}</h1>
      <form role="search" className="search-bar" onSubmit={(event) => event.preventDefault()}>
        <SearchIcon size={18} />
        <input
          ref={input}
          type="text"
          enterKeyHint="search"
          aria-label={en.search.label}
          placeholder={en.search.placeholder}
          autoComplete="off"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        {draft && (
          <button
            type="button"
            className="icon-button"
            aria-label={en.search.clear}
            onClick={() => {
              setDraft('');
              input.current?.focus();
            }}
          >
            <CloseIcon />
          </button>
        )}
      </form>

      <div className="search-layout">
        <aside className="filters">
          <button
            type="button"
            className="button filters-toggle"
            aria-expanded={filtersOpen}
            aria-controls="facets"
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            {active > 0 ? en.search.filtersActive(active) : en.search.filters}
          </button>
          <div id="facets" className={filtersOpen ? 'facets open' : 'facets'}>
            <FacetGroup
              title={en.search.facet.kinds}
              options={facets.kinds}
              selected={kinds}
              label={(kind) => en.kind.many[kind]}
              onChange={(next) => setFilters({ kinds: next })}
            />
            <FacetGroup
              title={en.search.facet.plugins}
              options={facets.plugins}
              selected={plugins}
              onChange={(next) => setFilters({ plugins: next })}
            />
            <FacetGroup
              title={en.search.facet.keywords}
              options={facets.keywords}
              selected={keywords}
              onChange={(next) => setFilters({ keywords: next })}
            />
          </div>
        </aside>

        <div className="results">
          <div className="results-head">
            <p role="status">{summary}</p>
            {active > 0 && (
              <button type="button" className="link-button" onClick={() => setFilters(NO_FILTERS)}>
                {en.search.clearFilters}
              </button>
            )}
          </div>
          {shown.map((hit) => (
            <HitCard key={hit.entry.id} hit={hit} />
          ))}
          {shown.length === 0 && (
            <StateMessage
              level="h2"
              title={en.search.emptyTitle}
              body={hits.length > 0 ? en.search.emptyWithFilters : en.search.emptyQuery}
            >
              {hits.length > 0 ? (
                <button type="button" className="button primary" onClick={() => setFilters(NO_FILTERS)}>
                  {en.search.clearFilters}
                </button>
              ) : (
                <Link className="button primary" href={searchHref()}>
                  {en.search.browseAll}
                </Link>
              )}
            </StateMessage>
          )}
        </div>
      </div>
    </div>
  );
}
