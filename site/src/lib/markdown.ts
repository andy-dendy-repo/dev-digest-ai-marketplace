import DOMPurify from 'dompurify';
import MarkdownIt from 'markdown-it';
import { en } from '../i18n/en';

export const ANCHOR_PREFIX = 'md-';

const markdown = new MarkdownIt({ html: true, linkify: true });

// The page title is the only h1, so document headings move one level down.
for (const rule of ['heading_open', 'heading_close'] as const) {
  markdown.renderer.rules[rule] = (tokens, index, options, _env, self) => {
    const token = tokens[index];
    if (token) token.tag = `h${Math.min(6, Number(token.tag.slice(1)) + 1)}`;
    return self.renderToken(tokens, index, options);
  };
}

// Diagrams are shown as source: the renderer would weigh more than the whole site. GitHub draws them.
const renderFence = markdown.renderer.rules.fence;
markdown.renderer.rules.fence = (tokens, index, options, env, self) => {
  const code = renderFence?.(tokens, index, options, env, self) ?? '';
  if (tokens[index]?.info.trim() !== 'mermaid') return code;
  const fileUrl = String(env?.fileUrl ?? '');
  return `${code}<p><a href="${markdown.utils.escapeHtml(fileUrl)}">${en.markdown.diagram}</a></p>\n`;
};

/** Same anchor names GitHub generates, so `#section` links in a README keep working. */
export const anchorName = (heading: string): string =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');

/** Resolves a link found in a repository file to an absolute https URL; null when it must not be a link. */
export function resolveLink(href: string, fileUrl: string): string | null {
  try {
    // `/docs/x.md` means the repository root on GitHub, not the root of github.com.
    const repositoryRoot = /^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[^/]+/.exec(fileUrl)?.[0];
    const rooted = href.startsWith('/') && !href.startsWith('//') && repositoryRoot ? repositoryRoot + href : href;
    const url = new URL(rooted, fileUrl);
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Renders repository markdown to sanitised HTML. Images become links, because the site makes no
 * requests to other hosts, and relative links point at the file on GitHub.
 */
export function renderMarkdown(source: string, fileUrl: string): string {
  const fragment = DOMPurify.sanitize(markdown.render(source, { fileUrl }), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'video', 'audio', 'source', 'picture'],
    FORBID_ATTR: ['style', 'class', 'id', 'name', 'srcset', 'target', 'background'],
    ALLOW_DATA_ATTR: false,
    RETURN_DOM_FRAGMENT: true,
  });
  if (!fragment) return '';

  for (const image of fragment.querySelectorAll('img')) {
    const url = resolveLink(image.getAttribute('src') ?? '', fileUrl);
    const label = image.getAttribute('alt') || url || '';
    if (url && !image.closest('a')) {
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.textContent = label;
      image.replaceWith(link);
    } else image.replaceWith(label);
  }

  const anchors = new Map<string, number>();
  for (const heading of fragment.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
    const name = anchorName(heading.textContent ?? '');
    const repeat = anchors.get(name) ?? 0;
    anchors.set(name, repeat + 1);
    heading.id = `${ANCHOR_PREFIX}${name}${repeat ? `-${repeat}` : ''}`;
  }

  for (const link of fragment.querySelectorAll('a')) {
    const href = link.getAttribute('href');
    const url = href === null ? null : resolveLink(href, fileUrl);
    if (url === null) {
      link.removeAttribute('href');
      continue;
    }
    // The hash belongs to the router: in-page anchors are handled on click and fall back to GitHub.
    if (href?.startsWith('#')) link.dataset.anchor = href.slice(1);
    link.setAttribute('href', url);
    link.setAttribute('rel', 'noreferrer');
  }

  for (const table of fragment.querySelectorAll('table')) {
    const scroller = document.createElement('div');
    scroller.className = 'table-scroll';
    scroller.tabIndex = 0;
    table.replaceWith(scroller);
    scroller.append(table);
  }
  for (const block of fragment.querySelectorAll('pre')) block.tabIndex = 0;

  const container = document.createElement('div');
  container.append(fragment);
  return container.innerHTML;
}
