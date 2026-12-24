import { useMemo, type MouseEvent } from 'react';
import { useCatalog } from '../catalog/CatalogContext';
import { useBody } from '../catalog/load';
import { en } from '../i18n/en';
import { ANCHOR_PREFIX, renderMarkdown } from '../lib/markdown';

function followAnchor(event: MouseEvent<HTMLElement>) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || !(event.target instanceof Element)) return;
  const anchor = event.target.closest<HTMLElement>('a[data-anchor]')?.dataset.anchor;
  if (anchor === undefined) return;
  const heading = document.getElementById(ANCHOR_PREFIX + decodeURIComponent(anchor));
  if (!heading) return;
  event.preventDefault();
  heading.scrollIntoView();
}

/** `fileUrl` is the GitHub URL of the file the markdown came from; relative links resolve against it. */
export function Markdown({ source, fileUrl }: { source: string; fileUrl: string }) {
  const html = useMemo(() => renderMarkdown(source, fileUrl), [source, fileUrl]);
  return <div className="prose" onClick={followAnchor} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Markdown that is fetched when shown, with its own loading and error states. */
export function RemoteMarkdown({ path, fileUrl }: { path: string; fileUrl: string }) {
  const { index } = useCatalog();
  const body = useBody(path, index.commit);
  if (body.status === 'loading') return <p className="muted">{en.state.loadingBody}</p>;
  if (body.status === 'error') {
    return (
      <div className="inline-error" role="alert">
        <p>{en.state.bodyError}</p>
        <button type="button" className="button" onClick={body.retry}>
          {en.state.retry}
        </button>
        <a href={fileUrl}>{en.state.openGithub}</a>
      </div>
    );
  }
  return <Markdown source={body.data} fileUrl={fileUrl} />;
}
