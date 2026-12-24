import { KINDS, type ArtifactKind, type PluginEntry } from '../catalog/types';
import { en } from '../i18n/en';

const artifactKinds = KINDS.filter((kind): kind is ArtifactKind => kind !== 'plugin');

/** One bar per file the plugin ships, coloured by kind, with the same numbers in words. */
export function ContentsStrip({ components }: { components: PluginEntry['components'] }) {
  const present = artifactKinds.filter((kind) => components[kind] > 0);
  if (present.length === 0) return null;
  return (
    <div className="strip">
      <span className="strip-bars" aria-hidden="true">
        {present.flatMap((kind) =>
          Array.from({ length: components[kind] }, (_, index) => <i key={`${kind}${index}`} className={`kind-${kind}`} />),
        )}
      </span>
      <span className="strip-text">
        {present.map((kind) => (
          <span key={kind} className={`kind-${kind}`}>
            {en.kind.count(kind, components[kind])}
          </span>
        ))}
      </span>
    </div>
  );
}
