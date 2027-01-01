import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseRules, readToken, resolve, scopeVars } from './css';

const ROOT = join(import.meta.dirname, '../../..');
const DIRS = ['packages/ui/src', 'apps/ui-docs/src', 'apps/frontend/src'];
const DEPTH = /var\(\s*(--(?:depth|shadow|elev|bevel|rim|solid|nav-active)-[a-z0-9-]+)\s*\)/g;

const read = (file: string) => readFileSync(join(ROOT, file), 'utf8');
const files = DIRS.flatMap((dir) =>
  globSync('**/*.{svelte,css,ts}', { cwd: join(ROOT, dir) }).map((name) => `${dir}/${name}`)
).filter((file) => !file.includes('/tokens/') && !file.includes('/generated/'));

const rules = parseRules(readToken('semantic.css'));
const light = scopeVars(rules, ':root');
const dark = { ...light, ...scopeVars(rules, ':root.dark') };
const flat = (value: string) =>
  value.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')');
const drawn = (name: string, vars: Record<string, string>) => flat(resolve(`var(${name})`, vars));

describe('depth', () => {
  it('rings a card with the border color over one small shadow, as on main', () => {
    expect(flat(light['--shadow-raised'])).toBe(
      '0 0 0 1px var(--border-default), 0 1px 2px rgb(0 0 0 / 0.04)'
    );
    expect(flat(dark['--shadow-raised'])).toBe(
      '0 0 0 1px var(--border-default), 0 1px 2px rgb(0 0 0 / 0.3)'
    );
    expect(drawn('--elev-1', light)).toBe(drawn('--shadow-raised', light));
    expect(drawn('--elev-1', dark)).toBe(drawn('--shadow-raised', dark));
  });

  it('lifts a hovered card, a menu and a dialog by the shadows of main', () => {
    expect(flat(light['--elev-2'])).toBe(
      '0 0 0 1px var(--border-default), 0 1px 2px rgb(0 0 0 / 0.04), 0 4px 12px rgb(0 0 0 / 0.04)'
    );
    expect(flat(light['--shadow-floating'])).toBe(
      '0 0 0 1px var(--material-glass-edge), 0 4px 12px rgb(0 0 0 / 0.06), 0 12px 32px rgb(0 0 0 / 0.08)'
    );
    expect(flat(dark['--shadow-floating'])).toBe(
      '0 0 0 1px var(--material-glass-edge), 0 4px 12px rgb(0 0 0 / 0.3), 0 12px 32px rgb(0 0 0 / 0.4)'
    );
    expect(flat(light['--shadow-overlay'])).toBe(
      '0 0 0 1px var(--material-glass-edge), 0 12px 24px rgb(0 0 0 / 0.1), 0 32px 64px rgb(0 0 0 / 0.14)'
    );
    expect(flat(dark['--shadow-overlay'])).toBe(
      '0 0 0 1px var(--material-glass-edge), 0 12px 24px rgb(0 0 0 / 0.4), 0 32px 64px rgb(0 0 0 / 0.5)'
    );
    for (const vars of [light, dark]) {
      expect(drawn('--shadow-lifted', vars)).toBe(drawn('--elev-2', vars));
      expect(drawn('--elev-3', vars)).toBe(drawn('--shadow-floating', vars));
      expect(drawn('--elev-4', vars)).toBe(drawn('--shadow-overlay', vars));
    }
  });

  it('has the glass, the sheen and the chosen sidebar row of main', () => {
    expect(flat(light['--shadow-glass'])).toBe(
      '0 1px 2px rgb(0 0 0 / 0.06), 0 20px 44px -22px rgb(0 0 0 / 0.32)'
    );
    expect(flat(dark['--shadow-glass'])).toBe(
      '0 1px 2px rgb(0 0 0 / 0.4), 0 24px 52px -20px rgb(0 0 0 / 0.65)'
    );
    expect(flat(light['--bevel-glass'])).toBe('inset 0 1px 14px rgb(255 255 255 / 0.08)');
    expect(flat(dark['--bevel-glass'])).toBe('inset 0 1px 16px rgb(255 255 255 / 0.05)');
    expect(flat(light['--rim-glass'])).toBe(
      'linear-gradient(135deg, rgb(255 255 255 / 0.95) 0%, rgb(255 255 255 / 0.45) 12%, rgb(255 255 255 / 0.2) 32%, rgb(255 255 255 / 0.14) 55%, rgb(255 255 255 / 0.3) 82%, rgb(255 255 255 / 0.8) 100%)'
    );
    expect(flat(dark['--rim-glass'])).toBe(
      'linear-gradient(rgb(255 255 255 / 0.07), rgb(255 255 255 / 0.07))'
    );
    expect(flat(light['--solid-sheen'])).toBe(
      'linear-gradient(oklch(1 0 0 / 0.16), oklch(1 0 0 / 0))'
    );
    expect(light['--solid-edge']).toBe('oklch(1 0 0 / 0.28)');
    expect(light['--nav-active-bg']).toBe('var(--bg-surface)');
    expect(flat(light['--nav-active-shadow'])).toBe(
      '0 1px 3px color-mix(in oklab, var(--neutral-10) 8%, transparent)'
    );
  });

  it('keeps the names the newer controls read', () => {
    for (const name of [
      '--depth-sheen',
      '--depth-raised',
      '--depth-recessed',
      '--depth-well',
      '--depth-knob',
      '--depth-knob-fill',
      '--field-depth',
      '--select-sheen',
      '--select-depth',
      '--elev-0',
      '--elev-ring',
      '--elev-edge',
      '--elev-bg-1',
      '--elev-bg-2',
      '--elev-bg-3',
      '--elev-bg-4'
    ])
      expect(light[name], name).toBeDefined();
  });

  it('is only ever read through a token that exists', () => {
    expect(files.length).toBeGreaterThan(300);
    const sources = files.map(read);
    const defined = new Set(Object.keys(light));
    for (const source of sources)
      for (const [, name] of source.matchAll(/(--[a-z0-9-]+)\s*[:=]/g)) defined.add(name);
    const gone = new Set<string>();
    for (const source of sources)
      for (const [, name] of source.matchAll(DEPTH)) if (!defined.has(name)) gone.add(name);
    expect([...gone].sort()).toEqual([]);
  });
});
