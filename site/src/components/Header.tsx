import { useCatalog } from '../catalog/CatalogContext';
import { en } from '../i18n/en';
import { toggleTheme, useTheme } from '../lib/theme';
import { Link } from '../router/Link';
import { formatRoute, searchHref, type Route } from '../router/router';
import { GithubIcon, MoonIcon, SearchIcon, SunIcon } from './icons';

const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

const links = [
  { route: 'search', href: searchHref(), label: en.nav.catalog },
  { route: 'whatsNew', href: formatRoute({ name: 'whatsNew' }), label: en.nav.whatsNew },
  { route: 'gettingStarted', href: formatRoute({ name: 'gettingStarted' }), label: en.nav.gettingStarted },
] as const;

export function Header({ route, onOpenPalette }: { route: Route; onOpenPalette: () => void }) {
  const { marketplace } = useCatalog().index;
  const theme = useTheme();
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link className="brand" href="#/" aria-current={route.name === 'home' ? 'page' : undefined}>
          <span className="brand-mark" aria-hidden="true">
            <i className="kind-plugin" />
            <i className="kind-skill" />
            <i className="kind-agent" />
          </span>
          <span>
            {en.site.brand} <span className="brand-suffix">{en.site.brandSuffix}</span>
          </span>
        </Link>
        <nav aria-label={en.nav.label}>
          {links.map((link) => (
            <Link key={link.route} href={link.href} aria-current={route.name === link.route ? 'page' : undefined}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="header-tools">
          <button type="button" className="palette-trigger" onClick={onOpenPalette} aria-label={en.nav.openPaletteLabel}>
            <SearchIcon />
            <span>{en.nav.openPalette}</span>
            <kbd>{isMac ? '⌘K' : 'Ctrl K'}</kbd>
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? en.nav.toLight : en.nav.toDark}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <a className="icon-button" href={`https://github.com/${marketplace.repo}`} aria-label={en.nav.github}>
            <GithubIcon />
          </a>
        </div>
      </div>
    </header>
  );
}
