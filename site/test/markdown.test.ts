// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '../src/lib/markdown';

const file = 'https://github.com/o/r/blob/main/plugins/x/README.md';
const render = (source: string) => {
  const container = document.createElement('div');
  container.innerHTML = renderMarkdown(source, file);
  return container;
};
const href = (source: string) => render(source).querySelector('a')?.getAttribute('href');

describe('renderMarkdown', () => {
  it('removes active content', () => {
    const html = renderMarkdown(
      '<script>alert(1)</script><img src=x onerror=alert(1)><svg onload=alert(1)></svg><iframe src="//e.com"></iframe>\n\n' +
        '<a href="javascript:alert(1)">x</a> [y](javascript:alert(1)) <form action="/"><input></form><p style="position:fixed">z</p>',
      file,
    );
    expect(html).not.toMatch(/<script|<svg|<iframe|<form|<input|<img|onerror|onload|href="javascript|style=/i);
  });

  it('rewrites relative links to GitHub and keeps absolute ones', () => {
    expect(href('[a](./skills/zod/SKILL.md)')).toBe('https://github.com/o/r/blob/main/plugins/x/skills/zod/SKILL.md');
    expect(href('[a](../y/README.md#top)')).toBe('https://github.com/o/r/blob/main/plugins/y/README.md#top');
    expect(href('[a](/LICENSE)')).toBe('https://github.com/o/r/blob/main/LICENSE');
    expect(href('[a](https://example.com/z)')).toBe('https://example.com/z');
  });

  it('turns images into links, so no other host is contacted', () => {
    const container = render('![Flow chart](docs/flow.png)');
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('a')?.textContent).toBe('Flow chart');
  });

  it('gives headings anchors one level below the page title', () => {
    const container = render('# How it works\n\n[jump](#how-it-works)');
    expect(container.querySelector('h2')?.id).toBe('md-how-it-works');
    expect(container.querySelector('a')?.dataset.anchor).toBe('how-it-works');
  });
});
