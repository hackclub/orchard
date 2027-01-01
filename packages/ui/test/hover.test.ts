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

  it("fills a ghost button on hover, as main's did, and only for a mouse", () => {
    const css = styles(join(ROOT, 'packages/ui/src/components/forms/Button.svelte'));
    const fine = css.slice(css.indexOf(`@media ${FINE}`));
    const at = fine.indexOf('.button--ghost:hover:not(:disabled) {');
    expect(at).toBeGreaterThan(0);
    const rule = fine.slice(at, fine.indexOf('}', at));
    expect(rule).toContain(
      'background-color: color-mix(in oklab, var(--neutral-10) 7%, transparent);'
    );
    expect(rule).toContain('color: var(--text-default);');
    expect(css).not.toContain('.button--icon.button--ghost:hover');
    expect(fine).toContain('var(--neutral-10) 11%');
    expect(fine).toContain('var(--red-solid) 18%');
  });

  it('only applies to a mouse or trackpad', () => {
    const found = files.flatMap((file) =>
      strays(styles(file)).map((selector) => `${relative(ROOT, file)}: ${selector}`)
    );
    expect(found).toEqual([]);
  });
});
