import { describe, expect, it } from 'vitest';
import { entryHref, formatRoute, parseHash, pluginHref, searchHref, type Route } from '../src/router/router';

describe('hash router', () => {
  it('round-trips every route', () => {
    const routes: Exclude<Route, { name: 'notFound' }>[] = [
      { name: 'home' },
      { name: 'whatsNew' },
      { name: 'gettingStarted' },
      { name: 'plugin', plugin: 'sdd-engineering', tab: 'readme' },
      { name: 'plugin', plugin: 'sdd-engineering', tab: 'changelog' },
      { name: 'artifact', kind: 'skill', plugin: 'engineering-practices', item: 'zod' },
      { name: 'search', q: 'c# & 50% off? ', kinds: ['skill', 'agent'], plugins: ['a'], keywords: ['x y', 'z'] },
    ];
    for (const route of routes) expect(parseHash(formatRoute(route))).toEqual(route);
  });

  it('treats an empty hash as home', () => {
    expect(parseHash('')).toEqual({ name: 'home' });
    expect(parseHash('#')).toEqual({ name: 'home' });
  });

  it('ignores unknown filter kinds and tabs', () => {
    expect(parseHash('#/search?kind=skill&kind=virus')).toMatchObject({ kinds: ['skill'] });
    expect(parseHash('#/plugin/x?tab=nope')).toMatchObject({ tab: 'readme' });
  });

  it('reports unknown and malformed paths as not found', () => {
    for (const hash of ['#/nope', '#/plugin', '#/artifact/plugin/a/b', '#/artifact/skill/a', '#/plugin/%E0%A4%A']) {
      expect(parseHash(hash)).toEqual({ name: 'notFound' });
    }
  });

  it('builds links', () => {
    expect(searchHref()).toBe('#/search');
    expect(searchHref({ q: 'a b', kinds: ['mcp'] })).toBe('#/search?q=a+b&kind=mcp');
    expect(pluginHref('x')).toBe('#/plugin/x');
    expect(entryHref({ kind: 'agent', plugin: 'x', name: 'y' })).toBe('#/artifact/agent/x/y');
  });
});
