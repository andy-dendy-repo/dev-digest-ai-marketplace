import type { PluginEntry } from '../catalog/types';
import { pluginHref } from '../router/router';
import { Link } from '../router/Link';
import { ContentsStrip } from './ContentsStrip';

export function PluginCard({ plugin }: { plugin: PluginEntry }) {
  return (
    <article className="card plugin-card">
      <header>
        <h3>
          <Link href={pluginHref(plugin.name)}>{plugin.displayName}</Link>
        </h3>
        {plugin.version && <span className="version">{plugin.version}</span>}
      </header>
      <p>{plugin.description}</p>
      <ContentsStrip components={plugin.components} />
    </article>
  );
}
