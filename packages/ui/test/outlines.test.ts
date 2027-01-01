import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../../..');
const roots = ['packages/ui/src/components', 'apps/ui-docs/src', 'apps/frontend/src'];
const files = roots.flatMap((dir) =>
  (readdirSync(resolve(root, dir), { recursive: true }) as string[])
    .filter((name) => /\.(svelte|css)$/.test(name) && !name.startsWith('routes/dev/'))
    .map((name) => `${dir}/${name}`)
);

const STROKE =
  /(?:^|[\s;{])(?:border|outline|box-shadow)\s*:\s*([^;}]*?(?:(?:inset\s+)?0 0 0 [\d.]+(?:px|rem)|[\d.]+(?:px|rem) (?:solid|dashed))[^;}]*)/g;
const FIELDS = /var\(--(?:control-edge|ctl-edge|ctl-edge-strong|status-error|border-field)\)/;
const FOCUS = /var\(--focus-ring|var\(--on-solid\)/;
const SYSTEM = /\b(?:CanvasText|transparent)\b|^1px solid var\(--material-border\)$/;

const ALLOWED: Record<string, string> = {
  'packages/ui/src/components/activity/LiveIsland.svelte': 'the edge of a floating island',
  'packages/ui/src/components/data/Sparkline.svelte': 'a gap cut around the end dot',
  'packages/ui/src/components/navigation/Sidebar.svelte': 'a gap cut around the presence dot',
  'packages/ui/src/components/settings/ColorArea.svelte': 'the thumb over any color',
  'packages/ui/src/components/settings/Slider.svelte': 'the thumb over any color',
  'packages/ui/src/components/settings/ThemePicker.svelte': 'the gap and ring of the chosen theme',
  'packages/ui/src/components/shell/ProjectSpotlight.svelte': 'stacked icons over a photo',
  'apps/ui-docs/src/routes/corners/+page.svelte': 'the plotted curves',
  'apps/ui-docs/src/routes/motion/GroupDemo.svelte': 'faces stacked over each other',
  'apps/ui-docs/src/routes/components/forms/field/+page.svelte': 'a hand-made field',
  'apps/ui-docs/src/routes/components/shell/icon-tile/+page.svelte':
    'the example of what not to do',
  'apps/frontend/src/routes/[orgSlug=orgSlug]/projects/new/+page.svelte': 'the icon over the banner'
};

const strokes = (source: string) =>
  [...source.matchAll(STROKE)]
    .map(([, value]) => value.replace(/\s+/g, ' ').trim())
    .filter((value) => ![FIELDS, FOCUS, SYSTEM].some((allowed) => allowed.test(value)));
const boxed = (source: string) =>
  source.match(/\bborder border-(?:edge|line|dashed)[\w-]*(?=[^\n]*(?:"|'))/g) ?? [];
const empty = (source: string) =>
  (source.match(/<style[\s\S]*<\/style>/)?.[0] ?? '').match(/[.:][\w-][^{};]*\{\s*\}/g) ?? [];

const FOCUSED = /[^{};]*:focus(?![-\w])[^{};]*\{[^}]*\}/g;
const pointed = (source: string) =>
  (source.match(FOCUSED) ?? [])
    .map((rule) => rule.replace(/\s+/g, ' ').trim())
    .filter((rule) => !/data-keys|:not\(:focus/.test(rule))
    .filter((rule) =>
      /(?:border(?:-\w+)*-color|box-shadow|outline(?:-color)?): (?!none|0|[^;]*transparent|var\(--mark-edge\))/.test(
        rule
      )
    );

describe('outlines', () => {
  it('are drawn only for fields, focus and the few named here', () => {
    const found = files
      .filter((file) => !(file in ALLOWED))
      .flatMap((file) => {
        const source = readFileSync(resolve(root, file), 'utf8');
        return [...strokes(source), ...boxed(source)].map((value) => `${file}: ${value}`);
      });
    expect(found).toEqual([]);
  });

  it('show on focus only from the keyboard', () => {
    const found = files.flatMap((file) =>
      pointed(readFileSync(resolve(root, file), 'utf8')).map((rule) => `${file}: ${rule}`)
    );
    expect(found).toEqual([]);
    expect(pointed('.a:focus { border-color: red; }')).toHaveLength(1);
    expect(pointed('.a:focus-visible { outline: 2px solid red; }')).toEqual([]);
  });

  it('leave no empty rule behind', () => {
    const found = files.flatMap((file) =>
      empty(readFileSync(resolve(root, file), 'utf8')).map((rule) => `${file}: ${rule}`)
    );
    expect(found).toEqual([]);
  });

  it('are caught in every form', () => {
    expect(strokes('.a { box-shadow: inset 0 0 0 1px var(--neutral-6); }')).toHaveLength(1);
    expect(strokes('.a { border: 1px solid var(--border-default); }')).toHaveLength(1);
    expect(strokes('.a { outline: 1px dashed red; }')).toHaveLength(1);
    expect(strokes('.a { box-shadow: inset 0 0 0 1px var(--material-border); }')).toHaveLength(1);
    expect(strokes('.a { border: 1px solid var(--control-edge); }')).toEqual([]);
    expect(strokes('.a { outline: 2px solid var(--focus-ring-color); }')).toEqual([]);
    expect(boxed('class="rounded-card border border-edge p-2"')).toHaveLength(1);
  });
});
