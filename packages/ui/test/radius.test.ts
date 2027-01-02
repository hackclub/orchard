import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CORNER,
  TILE,
  cornerRadius,
  innerRadius,
  switcherRadius,
  tileRadius
} from '../src/tokens/corner';

const root = resolve(import.meta.dirname, '../../..');
const roots = ['packages/ui/src/components', 'packages/ui/src/reticle', 'apps/ui-docs/src'];
const files = roots.flatMap((dir) =>
  (readdirSync(resolve(root, dir), { recursive: true }) as string[])
    .filter((name) => /\.(svelte|css)$/.test(name))
    .map((name) => `${dir}/${name}`)
);

const DECLARED =
  /(?:^|[;{\s"'`])(?:style:)?border(?:-[a-z]+){0,2}-radius(?::|=)\s*"?([^;"\n]+(?:\n[^;"}]+)*)/g;
const FREE = /^(?:0|inherit|50%|[12]px|\{.*|calc\(\s*var\(.*|min\(.*var\(.*|var\(--.*)$/s;
const LENGTH = /(?<![\w.-])(?:\d*\.)?\d+(?:px|rem|em)\b/g;

function strays(source: string) {
  const found: string[] = [];
  for (const [, value] of source.matchAll(DECLARED)) {
    const plain = value.trim();
    if (plain.startsWith('{') || FREE.test(plain)) continue;
    const loose = plain.replace(/var\([^()]*\)/g, '').match(LENGTH) ?? [];
    if (loose.some((length) => !/^[12]px$/.test(length)) || /\b999/.test(plain)) found.push(plain);
  }
  found.push(...(source.match(/rounded(?:-[a-z]+)*-\[(?!inherit)[^\]]+\]/g) ?? []));
  return found;
}

const defined = (source: string) =>
  [...source.matchAll(/(--radius-[\w-]+)['"]?\s*(?::|=)/g)].map(([, name]) => name);
const tokens = (...names: string[]) =>
  new Set(
    names.flatMap((name) =>
      defined(readFileSync(resolve(root, 'packages/ui/src/tokens', name), 'utf8'))
    )
  );
const LIBRARY = tokens('semantic.css', 'base.css', 'theme.css');
const USERS = [
  ['packages/ui', LIBRARY],
  ['apps/ui-docs', LIBRARY],
  ['apps/frontend', LIBRARY],
  ['apps/docs', tokens('semantic.css')]
] as const;
function missing(source: string, known = LIBRARY) {
  const own = new Set(defined(source));
  return [...source.matchAll(/var\(\s*(--radius-[\w-]+)\s*\)/g)]
    .map(([, name]) => name)
    .filter((name) => !known.has(name) && !own.has(name));
}

describe('corner radii', () => {
  it('only name tokens that exist, in the library and every app', () => {
    const found = USERS.flatMap(([app, known]) =>
      readdirSync(resolve(root, app, 'src'), { recursive: true, withFileTypes: true })
        .filter(
          (entry) => entry.isFile() && /\.(svelte|astro|css|ts|js|html|mdx?)$/.test(entry.name)
        )
        .flatMap((entry) => {
          const file = resolve(entry.parentPath, entry.name);
          return missing(readFileSync(file, 'utf8'), known).map(
            (name) => `${file.slice(root.length + 1)}: ${name}`
          );
        })
    );
    expect(found).toEqual([]);
  });

  it('and every other variable the library reads is set somewhere', () => {
    const sources = (readdirSync(resolve(root, 'packages/ui/src'), { recursive: true }) as string[])
      .filter((name) => /\.(svelte|css|ts)$/.test(name))
      .map((name) => [name, readFileSync(resolve(root, 'packages/ui/src', name), 'utf8')]);
    const set = new Set(
      sources.flatMap(([, source]) =>
        [...source.matchAll(/(--[a-z][\w-]*)['"`\]]*\s*(?::|=|,|\))|@property (--[\w-]+)/g)]
          .filter(
            ({ 0: whole, index }) =>
              !source.slice(index - 5, index + 1).includes('var(') || whole.includes(':')
          )
          .map(([, name, property]) => name ?? property)
      )
    );
    const families = sources.flatMap(([, source]) =>
      [...source.matchAll(/(--[a-z][\w-]*-)\$\{/g)].map(([, stem]) => stem)
    );
    const gone = sources.flatMap(([name, source]) =>
      [...source.matchAll(/var\(\s*(--[a-z][\w-]*)\s*\)/g)]
        .filter(
          ([, variable]) =>
            !set.has(variable) && !families.some((stem) => variable.startsWith(stem))
        )
        .map(([, variable]) => `${name}: ${variable}`)
    );
    expect(gone).toEqual([]);
  });

  it('are caught when their token is gone, unless there is a fallback', () => {
    expect(missing('a { border-radius: calc(var(--radius-bubble) * 1.6); }')).toEqual([
      '--radius-bubble'
    ]);
    expect(missing('a { border-radius: var(--radius-gone, var(--radius-card)); }')).toEqual([]);
    expect(missing('a { --radius-own: 4px; border-radius: var(--radius-own); }')).toEqual([]);
    expect(missing('a { border-radius: var(--radius-card); }')).toEqual([]);
  });

  it('come from tokens in every component and docs page (R-RADIUS-1)', () => {
    const found = files.flatMap((file) =>
      strays(readFileSync(resolve(root, file), 'utf8')).map((value) => `${file}: ${value}`)
    );
    expect(found).toEqual([]);
  });

  it('are caught when written as a length', () => {
    expect(strays('a { border-radius: 12px; }')).toEqual(['12px']);
    expect(strays('a { border-top-left-radius: 0.5rem; }')).toEqual(['0.5rem']);
    expect(strays('<i style:border-radius="999px">')).toEqual(['999px']);
    expect(strays('<i class="rounded-[14px]">')).toEqual(['rounded-[14px]']);
    expect(strays('a { border-radius: calc(var(--radius-card) * var(--corner-scale)); }')).toEqual(
      []
    );
  });

  it('make the sidebar search a pill and a full-width select a field', () => {
    const rule = (file: string, selector: string) =>
      readFileSync(resolve(root, 'packages/ui/src/components', file), 'utf8')
        .split(`\n  ${selector} {`)
        .slice(1)
        .map((after) => after.split('\n  }')[0])
        .join('\n');
    expect(rule('navigation/Sidebar.svelte', '.search')).toContain(
      'border-radius: var(--radius-pill);'
    );
    const field = '--ctl-radius: var(--radius-field);';
    expect(rule('forms/SelectTrigger.svelte', '.wrap--block > .trigger')).toContain(field);
    expect(rule('forms/SelectTrigger.svelte', '.trigger')).not.toContain('--ctl-radius');
    expect(rule('forms/internal/NativeSelect.svelte', '.select')).toContain(field);
  });

  it('grow with the element, then stop', () => {
    expect([20, 28, 32, 40, 80, 400].map((size) => cornerRadius(size))).toEqual([
      10, 14, 16, 20, 28, 28
    ]);
    expect(Object.values(TILE).map((size) => tileRadius(size))).toEqual([5, 6, 10]);
    expect([28, 32, 40].map(switcherRadius)).toEqual([14, 16, 20]);
  });

  it('shrink by the inset when nested', () => {
    expect(innerRadius(CORNER.card, 4, 200)).toBe(8);
    expect(innerRadius(CORNER.panel, 4, 200)).toBe(10);
    expect(innerRadius(CORNER.sheet, 8, 200)).toBe(12);
    expect(innerRadius(10, 8, 20)).toBe(6);
    expect(innerRadius(CORNER.panel, 24, 200)).toBe(14);
  });
});
