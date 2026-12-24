import type { ReactNode } from 'react';
import { useCatalog } from '../catalog/CatalogContext';
import { artifactsOf, findPlugin } from '../catalog/derive';
import type { ArtifactEntry, ArtifactKind } from '../catalog/types';
import { Command } from '../components/Command';
import { InstallPanel } from '../components/InstallPanel';
import { GithubIcon, KindIcon } from '../components/icons';
import { RemoteMarkdown } from '../components/Markdown';
import { en } from '../i18n/en';
import { Link } from '../router/Link';
import { pluginHref } from '../router/router';
import { NotFound } from './NotFound';

export function ArtifactDetail({ kind, plugin, item }: { kind: ArtifactKind; plugin: string; item: string }) {
  const { index } = useCatalog();
  const parent = findPlugin(index, plugin);
  const artifact = artifactsOf(index, plugin).find((entry) => entry.kind === kind && entry.name === item);
  if (!artifact || !parent) return <NotFound />;

  return (
    <div className="page">
      <header className="page-head">
        <p className="origin">
          <KindIcon kind={kind} />
          {en.kind.one[kind]} {en.search.inPlugin} <Link href={pluginHref(plugin)}>{parent.displayName}</Link>
        </p>
        <h1>{artifact.displayName}</h1>
        <p className="lead">{artifact.description || en.artifact.noDescription[kind]}</p>
      </header>

      <div className="detail-layout">
        <div className="detail-side">
          <Facts artifact={artifact} />
          <InstallPanel key={parent.id} plugin={parent} title={en.install.parentTitle(parent.displayName)} />
          <a className="source-link" href={artifact.githubUrl}>
            <GithubIcon /> {en.artifact.viewSource}
          </a>
        </div>
        <section className="detail-main">
          <h2>{en.artifact.body[kind]}</h2>
          {artifact.bodyPath ? (
            <RemoteMarkdown path={artifact.bodyPath} fileUrl={artifact.githubUrl} />
          ) : (
            <p className="muted">{en.artifact.noBody}</p>
          )}
        </section>
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function CodeList({ items }: { items: string[] }) {
  return (
    <ul className="code-list">
      {items.map((item) => (
        <li key={item}>
          <code>{item}</code>
        </li>
      ))}
    </ul>
  );
}

function Facts({ artifact }: { artifact: ArtifactEntry }) {
  const { kind, tools = [] } = artifact;
  const callable = kind === 'skill' || kind === 'agent' || kind === 'command';
  const invocation = [artifact.invocation, artifact.argumentHint].filter(Boolean).join(' ');
  return (
    <section className="panel">
      <h2>{en.artifact.facts}</h2>
      <dl className="facts">
        {callable && (
          <Fact label={en.artifact.invocation}>
            {artifact.invocation ? <Command text={invocation} /> : en.artifact.notInvocable}
            {artifact.invocation && artifact.manualOnly && <p className="muted small">{en.artifact.manualOnly}</p>}
            {artifact.invocation && !artifact.manualOnly && kind !== 'command' && (
              <p className="muted small">{en.artifact.automatic[kind]}</p>
            )}
          </Fact>
        )}
        {callable && (
          <Fact label={en.artifact.model}>
            {artifact.model ? <code>{artifact.model}</code> : en.artifact.inheritModel}
          </Fact>
        )}
        {callable && (
          <Fact label={en.artifact.tools}>{tools.length > 0 ? <CodeList items={tools} /> : en.artifact.allTools}</Fact>
        )}
        {artifact.event && (
          <Fact label={en.artifact.event}>
            <code>{artifact.event}</code>
          </Fact>
        )}
        {kind === 'hook' && (
          <Fact label={en.artifact.matcher}>
            {artifact.matcher ? <CodeList items={artifact.matcher.split('|')} /> : en.artifact.matchAll}
          </Fact>
        )}
        {artifact.transport && (
          <Fact label={en.artifact.transport}>
            <code>{artifact.transport}</code>
          </Fact>
        )}
        {artifact.version && <Fact label={en.artifact.version}>{artifact.version}</Fact>}
      </dl>
    </section>
  );
}
