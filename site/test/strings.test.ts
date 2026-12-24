import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseSync } from 'vite';
import { describe, expect, it } from 'vitest';

const src = path.join(import.meta.dirname, '../src');
const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((file) => /\.tsx?$/.test(file));

const VISIBLE_PROPS = new Set(['aria-label', 'aria-description', 'alt', 'title', 'placeholder', 'label', 'body']);
const hasWords = (text: unknown): boolean => typeof text === 'string' && /\p{L}{2,}/u.test(text);

interface Node {
  type: string;
  [key: string]: unknown;
}

const isNode = (value: unknown): value is Node => typeof (value as Node | null)?.type === 'string';

/** Text a JSX child or prop shows directly: raw text, string literals and template strings. */
function literalText(node: unknown): string[] {
  if (!isNode(node)) return [];
  if (node.type === 'JSXText' || node.type === 'Literal') return hasWords(node.value) ? [String(node.value).trim()] : [];
  if (node.type === 'JSXExpressionContainer') return literalText(node.expression);
  if (node.type === 'ConditionalExpression') return [...literalText(node.consequent), ...literalText(node.alternate)];
  if (node.type === 'LogicalExpression') return literalText(node.right);
  if (node.type === 'TemplateLiteral') {
    return (node.quasis as { value: { raw: string } }[]).map((quasi) => quasi.value.raw).filter(hasWords);
  }
  return [];
}

function hardcodedText(node: unknown, found: string[] = []): string[] {
  if (Array.isArray(node)) node.forEach((item) => hardcodedText(item, found));
  else if (node && typeof node === 'object') {
    if (isNode(node) && (node.type === 'JSXElement' || node.type === 'JSXFragment')) {
      found.push(...(node.children as unknown[]).flatMap(literalText));
    }
    if (isNode(node) && node.type === 'JSXAttribute' && VISIBLE_PROPS.has((node.name as { name: string }).name)) {
      found.push(...literalText(node.value));
    }
    Object.values(node).forEach((value) => hardcodedText(value, found));
  }
  return found;
}

const check = (name: string, code: string) => hardcodedText(parseSync(name, code).program);

describe('user-visible text', () => {
  it('is detected by this check', () => {
    expect(check('a.tsx', 'const a = <p title="Some title">Hello {b ? "one thing" : `two ${c}`}</p>;')).toHaveLength(4);
  });

  it.each(files.filter((file) => file.endsWith('.tsx')))('comes from i18n in %s', (file) => {
    // Key names are the same in every language.
    expect(check(file, readFileSync(path.join(src, file), 'utf8')).filter((text) => !['Esc', 'Ctrl K'].includes(text))).toEqual([]);
  });

  it.each(files)('has no Cyrillic in %s', (file) => {
    expect(readFileSync(path.join(src, file), 'utf8')).not.toMatch(/\p{Script=Cyrillic}/u);
  });
});
