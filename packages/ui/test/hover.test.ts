import { globSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '../../..');
const SOURCES = ['packages/ui/src', 'apps/ui-docs/src', 'apps/frontend/src'];
const FINE = '(hover: hover) and (pointer: fine)';

function styles(file: string) {
  const text = readFileSync(file, 'utf8');
  if (file.endsWith('.css')) return text;
  return [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(([, css]) => css).join('\n');
}

function strays(css: string) {
  const found: string[] = [];
  const stack: string[] = [];
  let head = '';
  for (const char of css.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (char === '{') {
      const selector = head.trim();
      if (/:hover/.test(selector) && ![...stack, selector].some((at) => at.includes(FINE)))
        found.push(selector);
      stack.push(selector);
      head = '';
    } else if (char === '}') {
      stack.pop();
      head = '';
    } else if (char === ';') head = '';
    else head += char;
  }
  return found;
}

const files = SOURCES.flatMap((dir) =>
  globSync('**/*.{svelte,css}', { cwd: join(ROOT, dir) }).map((name) => join(ROOT, dir, name))
);

describe('hover', () => {
  it('finds a hover style that a finger could trigger', () => {
    expect(strays('.a:hover { color: red; }')).toEqual(['.a:hover']);
    expect(strays(`@media ${FINE} { .a:hover { color: red; } }`)).toEqual([]);
  });

  it('only applies to a mouse or trackpad', () => {
    const found = files.flatMap((file) =>
      strays(styles(file)).map((selector) => `${relative(ROOT, file)}: ${selector}`)
    );
    expect(found).toEqual([]);
  });
});
