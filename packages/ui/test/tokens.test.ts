import { describe, expect, it } from 'vitest';
import { contrastOver } from '../src/tokens/color';
import type { Scheme } from '../src/tokens/spec';
import {
  DEFAULT_THEME,
  accentVars,
  resolveTheme,
  themeCss,
  themeVars,
  type UiThemeOverrides
} from '../src/tokens/theme';
import { parseRules, readRefined, readToken, references, resolve, scopeVars } from './css';

const SCHEMES: Scheme[] = ['light', 'dark'];
const semantic = parseRules(readToken('semantic.css'));
const shipped = parseRules(readToken('scales.css'));

function allVars(scheme: Scheme, overrides: UiThemeOverrides = {}): Record<string, string> {
  const scales = themeVars(resolveTheme(overrides), scheme);
  const light = { ...scopeVars(semantic, ':root'), ...themeVars(resolveTheme(overrides), 'light') };
  if (scheme === 'light') return light;
  return { ...light, ...scopeVars(semantic, ':root.dark'), ...scales };
}

const WHITE_ON_SOLID = 'oklch(1 0 0)';

function color(name: string, scheme: Scheme, overrides?: UiThemeOverrides): string {
  const value = resolve(`var(${name})`, allVars(scheme, overrides));
  if (value === WHITE_ON_SOLID) return '#ffffff';
  expect(value, `${name} in ${scheme}`).toMatch(/^#[0-9a-f]{6}$/);
  return value;
}

describe('color tokens', () => {
  it('ships scales.css in step with the generator', () => {
    expect(scopeVars(shipped, ':root')).toEqual(accentVars(DEFAULT_THEME, 'light'));
    expect(scopeVars(shipped, ':root.dark')).toEqual(accentVars(DEFAULT_THEME, 'dark'));
    const refined = resolveTheme({ refined: true });
    const layer = parseRules(readRefined('scales.css'));
    expect(scopeVars(layer, ':root')).toEqual(accentVars(refined, 'light'));
    expect(scopeVars(layer, ':root.dark')).toEqual(accentVars(refined, 'dark'));
  });

  it('defines every scale token in light and dark', () => {
    const light = Object.keys(accentVars(DEFAULT_THEME, 'light')).sort();
    const dark = Object.keys(accentVars(DEFAULT_THEME, 'dark')).sort();
    expect(dark).toEqual(light);
    for (const scale of ['neutral', 'accent', 'red', 'amber', 'green', 'blue']) {
      for (let step = 1; step <= 10; step++) expect(light).toContain(`--${scale}-${step}`);
    }
  });

  it('resolves every var() the semantic tokens use in both schemes', () => {
    const runtime = new Set(['--theme-grain']);
    for (const scheme of SCHEMES) {
      const all = allVars(scheme);
      const selectors = scheme === 'light' ? [':root'] : [':root', ':root.dark'];
      const missing = new Set<string>();
      for (const rule of semantic.filter((r) => selectors.includes(r.selector))) {
        for (const value of Object.values(rule.decls)) {
          for (const name of references(value, all)) {
            if (all[name] === undefined && !runtime.has(name)) missing.add(name);
          }
        }
      }
      expect([...missing], scheme).toEqual([]);
    }
  });

  it('keeps the semantic color tokens as concrete colors in both schemes', () => {
    const names = [
      '--bg-app',
      '--bg-sheet',
      '--bg-surface',
      '--bg-raised',
      '--bg-sunken',
      '--bg-hover',
      '--bg-active',
      '--bg-overlay',
      '--text-default',
      '--text-muted',
      '--text-faint',
      '--text-link',
      '--text-on-accent',
      '--border-default',
      '--border-strong',
      '--accent',
      '--accent-hover',
      '--accent-subtle',
      '--status-success',
      '--status-warning',
      '--status-error',
      '--status-info',
      '--status-neutral',
      '--status-success-bg',
      '--status-warning-bg',
      '--status-error-bg',
      '--status-info-bg',
      '--status-neutral-bg'
    ];
    for (const scheme of SCHEMES) for (const name of names) color(name, scheme);
  });
});

describe('contrast', () => {
  const grounds = ['--bg-app', '--bg-surface', '--bg-raised', '--bg-sheet'];
  const AA = 4.5;

  it('keeps body and muted text AA on every ground', () => {
    for (const scheme of SCHEMES) {
      for (const fg of ['--text-default', '--text-muted']) {
        for (const bg of grounds) {
          const ratio = contrastOver(color(fg, scheme), color(bg, scheme));
          expect(ratio, `${fg} on ${bg} (${scheme})`).toBeGreaterThanOrEqual(AA);
        }
      }
    }
  });

  it('keeps refined faint text AA on every ground', () => {
    const refined = { refined: true };
    for (const scheme of SCHEMES) {
      for (const bg of grounds) {
        const ratio = contrastOver(
          color('--text-faint', scheme, refined),
          color(bg, scheme, refined)
        );
        expect(ratio, `--text-faint on ${bg} (${scheme})`).toBeGreaterThanOrEqual(AA);
      }
    }
  });

  it('keeps links and accent fills AA', () => {
    for (const scheme of SCHEMES) {
      expect(
        contrastOver(color('--text-link', scheme), color('--bg-surface', scheme)),
        `link (${scheme})`
      ).toBeGreaterThanOrEqual(AA);
      for (const fill of ['--accent', '--accent-hover']) {
        expect(
          contrastOver(color('--text-on-accent', scheme), color(fill, scheme)),
          `on-accent on ${fill} (${scheme})`
        ).toBeGreaterThanOrEqual(AA);
      }
    }
  });

  it('keeps status text AA on its own tint', () => {
    for (const scheme of SCHEMES) {
      for (const kind of ['success', 'warning', 'error', 'info']) {
        expect(
          contrastOver(color(`--status-${kind}`, scheme), color(`--status-${kind}-bg`, scheme)),
          `${kind} (${scheme})`
        ).toBeGreaterThanOrEqual(AA);
      }
    }
  });

  it('keeps white icons at 3:1 on solid status fills', () => {
    for (const scheme of SCHEMES) {
      for (const kind of ['success', 'error', 'info']) {
        expect(
          contrastOver(color('--on-solid', scheme), color(`--status-${kind}-solid`, scheme)),
          `${kind} solid (${scheme})`
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('radius', () => {
  const rem = (value: string) => {
    const match = value.match(/calc\(([\d.]+)rem \* ([\d.]+)\)/);
    expect(match, value).not.toBeNull();
    return Number(match![1]) * Number(match![2]);
  };
  const radius = (name: string, scale = 1) =>
    rem(resolve(`var(${name})`, { ...allVars('light'), '--radius-scale': String(scale) }));

  it('grows with size', () => {
    for (const ladder of [
      ['--radius-xs', '--radius-sm', '--radius-md', '--radius-lg', '--radius-xl', '--radius-2xl'],
      [
        '--radius-floor',
        '--radius-control',
        '--radius-card',
        '--radius-panel',
        '--radius-widget',
        '--radius-sheet'
      ]
    ]) {
      const values = ladder.map((name) => radius(name));
      expect(values).toEqual([...values].sort((a, b) => a - b));
      expect(new Set(values).size).toBe(values.length);
    }
  });

  it('follows the radius scale override', () => {
    for (const name of ['--radius-control', '--radius-card', '--radius-sheet']) {
      expect(radius(name, 2)).toBeCloseTo(radius(name, 1) * 2);
      expect(radius(name, 0)).toBe(0);
    }
  });
});

describe('theme contract', () => {
  const other: UiThemeOverrides = { accent: { hue: 250 } };
  const tinted = (name: string) =>
    name === '--accent' || name.startsWith('--accent-') || name.startsWith('--neutral-');
  const accentRefs = (value: string, all: Record<string, string>) =>
    [...references(value, all)].some(tinted);

  it('recolors every accent or neutral derived token from the accent override alone', () => {
    for (const scheme of SCHEMES) {
      const before = allVars(scheme);
      const after = allVars(scheme, other);
      const rules = semantic.filter((r) =>
        scheme === 'light' ? r.selector === ':root' : [':root', ':root.dark'].includes(r.selector)
      );
      const derived: string[] = [];
      for (const rule of rules) {
        for (const [name, value] of Object.entries(rule.decls)) {
          const was = resolve(`var(${name})`, before);
          const now = resolve(`var(${name})`, after);
          if (accentRefs(value, before)) {
            derived.push(name);
            expect(now, `${name} (${scheme}) should follow the accent`).not.toBe(was);
          } else {
            expect(now, `${name} (${scheme}) should not move`).toBe(was);
          }
        }
      }
      for (const name of ['--accent', '--accent-hover', '--accent-subtle', '--text-link']) {
        expect(derived).toContain(name);
      }
      expect(derived.length).toBeGreaterThan(8);
    }
  });

  it('keeps status colors fixed when the accent changes', () => {
    for (const scheme of SCHEMES) {
      for (const kind of ['red', 'amber', 'green', 'blue']) {
        for (let step = 1; step <= 10; step++) {
          expect(accentVars(resolveTheme(other), scheme)[`--${kind}-${step}`]).toBe(
            accentVars(DEFAULT_THEME, scheme)[`--${kind}-${step}`]
          );
        }
      }
    }
  });

  it('keeps accent text readable for any hue', () => {
    for (const hue of [0, 60, 120, 180, 240, 300]) {
      for (const scheme of SCHEMES) {
        const overrides = { accent: { hue } };
        expect(
          contrastOver(
            color('--text-on-accent', scheme, overrides),
            color('--accent', scheme, overrides)
          ),
          `hue ${hue} (${scheme})`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('drains the accent from the neutrals at tint 0 and leaves the accent alone', () => {
    const grey = (hex: string) =>
      Math.max(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))) -
      Math.min(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
    for (const scheme of SCHEMES) {
      const plain: UiThemeOverrides = { tint: 0 };
      expect(grey(color('--bg-app', scheme))).toBeGreaterThan(1);
      for (const name of ['--bg-app', '--bg-surface', '--bg-raised', '--border-default']) {
        expect(grey(color(name, scheme, plain)), `${name} (${scheme})`).toBeLessThanOrEqual(1);
      }
      expect(color('--accent', scheme, plain)).toBe(color('--accent', scheme));
      for (const fg of ['--text-default', '--text-muted', '--text-faint']) {
        const look = fg === '--text-faint' ? { ...plain, refined: true } : plain;
        for (const bg of ['--bg-app', '--bg-surface', '--bg-raised', '--bg-sunken']) {
          expect(
            contrastOver(color(fg, scheme, look), color(bg, scheme, look)),
            `${fg} on ${bg} (${scheme})`
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('emits radius scale and fonts with the accent in the generated css', () => {
    const css = themeCss(resolveTheme({ radiusScale: 1.5, fonts: { sans: 'Inter, sans-serif' } }));
    expect(css).toContain('--radius-scale: 1.5;');
    expect(css).toContain('--font-sans: Inter, sans-serif;');
    expect(css).toContain(':root.dark {');
  });
});
