import type { KeyboardEvent } from 'react';
import { useCatalog } from '../catalog/CatalogContext';
import { artifactsOf, findPlugin, pluginsOf } from '../catalog/derive';
import type { PluginEntry } from '../catalog/types';
import { DependencyGraph } from '../components/DependencyGraph';
import { InstallPanel } from '../components/InstallPanel';
import { GithubIcon, KindIcon } from '../components/icons';
import { RemoteMarkdown } from '../components/Markdown';
import { ReleaseList } from '../components/ReleaseList';
import { en } from '../i18n/en';
import { Link } from '../router/Link';
import { entryHref, navigate, PLUGIN_TABS, pluginHref, searchHref, type PluginTab } from '../router/router';
import { NotFound } from './NotFound';

export function PluginDetail({ name, tab }: { name: string; tab: PluginTab }) {
  const { index } = useCatalog();
  const plugin = findPlugin(index, name);
  if (!plugin) return <NotFound />;
  const artifacts = artifactsOf(index, plugin.name);

  return (
    <div className="page">
      <header className="page-head">
        <h1>{plugin.displayName}</h1>
        <div className="badges">
          {plugin.version && <span className="badge badge-latest">{en.plugin.latest(plugin.version)}</span>}
          {plugin.stableVersion && <span className="badge">{en.plugin.stable(plugin.stableVersion)}</span>}
          {plugin.author && <span className="muted">{en.plugin.by(plugin.author)}</span>}
        </div>
        <p className="lead">{plugin.description}</p>
        {plugin.keywords.length > 0 && (
          <ul className="tags">
            {plugin.keywords.map((keyword) => (
              <li key={keyword}>
                <Link href={searchHref({ keywords: [keyword] })}>{keyword}</Link>
              </li>
            ))}
          </ul>
        )}
      </header>

      <div className="detail-layout">
        <div className="detail-side">
          <InstallPanel key={plugin.id} plugin={plugin} />
          <section className="panel">
            <h2>{en.plugin.dependencies}</h2>
            <DependencyGraph plugins={pluginsOf(index)} self={plugin} />
          </section>
          <a className="source-link" href={plugin.githubUrl}>
            <GithubIcon /> {en.plugin.viewSource}
          </a>
        </div>

        <div className="detail-main">
          <section>
            <h2>{en.plugin.contents}</h2>
            {artifacts.length === 0 && <p className="muted">{en.plugin.noContents}</p>}
            <ul className="contents">
              {artifacts.map((artifact) => (
                <li key={artifact.id}>
                  <KindIcon kind={artifact.kind} />
                  <div>
                    <Link href={entryHref(artifact)}>{artifact.displayName}</Link>
                    <span className="muted small">{en.kind.one[artifact.kind]}</span>
                    <p className="clamp">{artifact.description || en.artifact.noDescription[artifact.kind]}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <Documents plugin={plugin} tab={tab} />
        </div>
      </div>
    </div>
  );
}

function Documents({ plugin, tab }: { plugin: PluginEntry; tab: PluginTab }) {
  const open = (next: PluginTab) => navigate(pluginHref(plugin.name, next), { replace: true });

  const onKeyDown = (event: KeyboardEvent) => {
    const current = PLUGIN_TABS.indexOf(tab);
    const targets: Record<string, number> = {
      ArrowRight: (current + 1) % PLUGIN_TABS.length,
      ArrowLeft: (current - 1 + PLUGIN_TABS.length) % PLUGIN_TABS.length,
      Home: 0,
      End: PLUGIN_TABS.length - 1,
    };
    const next = PLUGIN_TABS[targets[event.key] ?? -1];
    if (!next) return;
    event.preventDefault();
    open(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <section className="documents">
      <div role="tablist" aria-label={en.plugin.tabsLabel} className="tabs" onKeyDown={onKeyDown}>
        {PLUGIN_TABS.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`tab-${name}`}
            aria-selected={name === tab}
            aria-controls="tab-panel"
            tabIndex={name === tab ? 0 : -1}
            onClick={() => open(name)}
          >
            {en.plugin.tabs[name]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`}>
        <Document plugin={plugin} tab={tab} />
      </div>
    </section>
  );
}

function Document({ plugin, tab }: { plugin: PluginEntry; tab: PluginTab }) {
  if (tab === 'changelog' && plugin.changelog.length > 0) {
    const releases = plugin.changelog.map((release) => ({ ...release, plugin: plugin.name }));
    return <ReleaseList releases={releases} showPlugin={false} />;
  }
  const path = { readme: plugin.bodyPath, changelog: null, compatibility: plugin.compatibility }[tab];
  if (!path) return <p className="muted">{en.plugin.missing[tab]}</p>;
  const file = tab === 'readme' ? 'README.md' : 'COMPATIBILITY.md';
  // Plugin URLs point at a directory (`/tree/`); links inside a document resolve against the file.
  return <RemoteMarkdown path={path} fileUrl={`${plugin.githubUrl.replace('/tree/', '/blob/')}/${file}`} />;
}
