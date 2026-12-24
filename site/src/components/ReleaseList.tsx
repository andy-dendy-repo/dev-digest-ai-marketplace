import { useCatalog } from '../catalog/CatalogContext';
import { findPlugin, type PluginRelease } from '../catalog/derive';
import { en } from '../i18n/en';
import { formatDate } from '../lib/format';
import { Link } from '../router/Link';
import { pluginHref } from '../router/router';
import { Markdown } from './Markdown';

interface Props {
  releases: PluginRelease[];
  showPlugin?: boolean;
}

export function ReleaseList({ releases, showPlugin = true }: Props) {
  const { index } = useCatalog();
  const changelogUrl = (plugin: string) =>
    `${findPlugin(index, plugin)?.githubUrl.replace('/tree/', '/blob/') ?? ''}/CHANGELOG.md`;
  return (
    <ol className="releases">
      {releases.map((release) => (
        <li key={`${release.plugin}@${release.version}`}>
          <div className="release-meta">
            {release.date ? <time dateTime={release.date}>{formatDate(release.date)}</time> : en.plugin.undated}
          </div>
          <div className="release-body">
            <h3>
              {showPlugin && <Link href={pluginHref(release.plugin, 'changelog')}>{findPlugin(index, release.plugin)?.displayName}</Link>}
              <span className="version">{release.version}</span>
            </h3>
            {release.body && <Markdown source={release.body} fileUrl={changelogUrl(release.plugin)} />}
          </div>
        </li>
      ))}
    </ol>
  );
}
