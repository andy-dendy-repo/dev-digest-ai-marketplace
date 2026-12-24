import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CatalogContext } from './catalog/CatalogContext';
import { useCatalogIndex } from './catalog/load';
import type { CatalogIndex } from './catalog/types';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Palette } from './components/Palette';
import { LoadError, Loading } from './components/StateMessage';
import { en } from './i18n/en';
import { parseHash, targetScroll, useHash, type Route } from './router/router';
import { ArtifactDetail } from './screens/ArtifactDetail';
import { GettingStarted } from './screens/GettingStarted';
import { Home } from './screens/Home';
import { NotFound } from './screens/NotFound';
import { PluginDetail } from './screens/PluginDetail';
import { Search } from './screens/Search';
import { WhatsNew } from './screens/WhatsNew';
import { createSearch } from './search/search';

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case 'home':
      return <Home />;
    case 'search':
      return <Search {...route} />;
    case 'plugin':
      return <PluginDetail name={route.plugin} tab={route.tab} />;
    case 'artifact':
      return <ArtifactDetail kind={route.kind} plugin={route.plugin} item={route.item} />;
    case 'whatsNew':
      return <WhatsNew />;
    case 'gettingStarted':
      return <GettingStarted />;
    case 'notFound':
      return <NotFound />;
  }
}

function routeTitle(route: Route): string {
  const { pageTitle, title } = en.site;
  switch (route.name) {
    case 'home':
      return title;
    case 'search':
      return pageTitle(route.q || en.search.title);
    case 'plugin':
      return pageTitle(route.plugin);
    case 'artifact':
      return pageTitle(route.item);
    case 'whatsNew':
      return pageTitle(en.whatsNew.title);
    case 'gettingStarted':
      return pageTitle(en.gettingStarted.title);
    case 'notFound':
      return pageTitle(en.state.notFoundTitle);
  }
}

/** A new page starts when the path changes; query changes (filters, tabs) stay on the same page. */
const pageKey = (hash: string): string => hash.replace(/\?.*$/s, '') || '#/';

function Shell({ index, route, page }: { index: CatalogIndex; route: Route; page: string }) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  const shownPage = useRef(page);
  const catalog = useMemo(() => ({ index, engine: createSearch(index.entries) }), [index]);

  useLayoutEffect(() => {
    if (shownPage.current === page) return;
    shownPage.current = page;
    window.scrollTo({ top: targetScroll(), behavior: 'instant' });
    main.current?.focus({ preventScroll: true });
  }, [page]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <CatalogContext value={catalog}>
      <Header route={route} onOpenPalette={() => setPaletteOpen(true)} />
      <main id="content" ref={main} tabIndex={-1} key={page}>
        <Screen route={route} />
      </main>
      <Footer />
      {paletteOpen && <Palette onClose={() => setPaletteOpen(false)} />}
    </CatalogContext>
  );
}

export function App() {
  const hash = useHash();
  const route = useMemo(() => parseHash(hash), [hash]);
  const catalog = useCatalogIndex();

  useEffect(() => {
    document.title = routeTitle(route);
  }, [route]);

  if (catalog.status === 'loading') return <Loading />;
  if (catalog.status === 'error') return <LoadError onRetry={catalog.retry} />;
  return (
    <>
      <a
        className="skip-link"
        href="#content"
        onClick={(event) => {
          // The hash belongs to the router, so move focus by hand.
          event.preventDefault();
          document.getElementById('content')?.focus();
        }}
      >
        {en.site.skipToContent}
      </a>
      <Shell index={catalog.data} route={route} page={pageKey(hash)} />
    </>
  );
}
