import type { ComposedPalette } from './generate';
import { CORNER, TILE, cornerRadius, tileRadius } from './corner';
import { sharpenScales } from './high-contrast';
import { materialVars } from './materials';
import { generateScales } from './scales';
import {
  DEFAULT_ACCENT,
  hueToAngle,
  presetById,
  radiusFor,
  sanitizeSpec,
  type Scheme,
  type ThemeSpec
} from './spec';

export type Contrast = 'default' | 'high';

export type UiTheme = {
  accent: { hue: number; vividness: number };
  tint: number;
  radiusScale: number;
  fonts: { sans: string; mono: string };
};

export type UiThemeOverrides = {
  accent?: Partial<UiTheme['accent']>;
  tint?: number;
  radiusScale?: number;
  fonts?: Partial<UiTheme['fonts']>;
};

const base = presetById('orchard')!.spec;

export const DEFAULT_THEME: UiTheme = {
  accent: { ...DEFAULT_ACCENT },
  tint: 0,
  radiusScale: 1,
  fonts: {
    sans: "'Allo', 'Allo Fallback', ui-sans-serif, system-ui, sans-serif",
    mono: "'JetBrains Mono', 'JetBrains Mono Fallback', ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace"
  }
};

const sized = (px: number) => cornerRadius(px) / 16;

const RADII = {
  check: CORNER.check / 16,
  'mark-sm': sized(16),
  mark: sized(24),
  'control-sm': sized(28),
  control: sized(40),
  'control-lg': sized(44),
  'tile-sm': tileRadius(TILE.sm) / 16,
  'tile-md': tileRadius(TILE.md) / 16,
  'tile-lg': tileRadius(TILE.lg) / 16,
  strip: CORNER.card / 16,
  data: CORNER.data / 16,
  field: CORNER.field / 16,
  row: CORNER.row / 16,
  'switch-sm': sized(28),
  switch: sized(36),
  'switch-lg': sized(44),
  card: CORNER.card / 16,
  panel: CORNER.panel / 16,
  sheet: CORNER.sheet / 16,
  floor: CORNER.floor / 16,
  xs: 0.25,
  sm: 0.375,
  md: 0.5,
  lg: 0.625,
  xl: 0.75,
  '2xl': 1.25
};

const RADIUS_CAPS: Record<string, number> = {
  check: 0.35,
  floor: 0.5,
  row: 0.5
};

const radiusVars = (): Record<string, string> =>
  Object.fromEntries(
    Object.entries(RADII).map(([name, rem]) => {
      const scaled = `calc(${rem}rem * var(--radius-scale))`;
      const cap = RADIUS_CAPS[name];
      return [`--radius-${name}`, cap ? `min(${scaled}, ${cap}rem)` : scaled];
    })
  );

const defined = <T extends object>(value: T | undefined): Partial<T> =>
  Object.fromEntries(Object.entries(value ?? {}).filter(([, v]) => v !== undefined)) as Partial<T>;

export function resolveTheme(overrides: UiThemeOverrides = {}): UiTheme {
  return {
    accent: { ...DEFAULT_THEME.accent, ...defined(overrides.accent) },
    tint: overrides.tint ?? DEFAULT_THEME.tint,
    radiusScale: overrides.radiusScale ?? DEFAULT_THEME.radiusScale,
    fonts: { ...DEFAULT_THEME.fonts, ...defined(overrides.fonts) }
  };
}

export function themeSpec(theme: UiTheme): ThemeSpec {
  return sanitizeSpec({
    ...base,
    blend: base.blend * theme.tint,
    angle: hueToAngle(theme.accent.hue),
    radius: radiusFor(theme.accent.vividness)
  });
}

export function accentVars(theme: UiTheme, scheme: Scheme): Record<string, string> {
  return generateScales(themeSpec(theme), scheme);
}

export function paletteVars(
  spec: ThemeSpec,
  scheme: Scheme,
  palette?: ComposedPalette,
  contrast: Contrast = 'default'
): Record<string, string> {
  const generated = generateScales(spec, scheme, palette);
  const scales = contrast === 'high' ? sharpenScales(generated) : generated;
  return { ...scales, ...materialVars(scales, scheme) };
}

export function themeVars(theme: UiTheme, scheme: Scheme): Record<string, string> {
  return {
    ...paletteVars(themeSpec(theme), scheme),
    '--radius-scale': String(theme.radiusScale),
    ...radiusVars(),
    '--font-sans': theme.fonts.sans,
    '--font-mono': theme.fonts.mono
  };
}

const block = (selector: string, vars: Record<string, string>) =>
  [`${selector} {`, ...Object.entries(vars).map(([k, v]) => `\t${k}: ${v};`), '}'].join('\n');

export function themeCss(theme: UiTheme): string {
  return [
    block(":root,\n[data-scheme='light']", themeVars(theme, 'light')),
    '',
    block(":root.dark,\n[data-scheme='dark']", themeVars(theme, 'dark')),
    ''
  ].join('\n');
}

const areas = new WeakMap<Document, CSSStyleSheet>();

function applyToAreas(page: Document, theme: UiTheme | null) {
  const Sheet = page.defaultView?.CSSStyleSheet;
  if (!Sheet || !page.adoptedStyleSheets) return;
  let sheet = areas.get(page);
  if (!sheet) {
    if (!theme) return;
    sheet = new Sheet();
    areas.set(page, sheet);
    page.adoptedStyleSheets = [...page.adoptedStyleSheets, sheet];
  }
  sheet.replaceSync(
    theme
      ? (['light', 'dark'] as const)
          .map((scheme) => block(`html:root [data-scheme='${scheme}']`, themeVars(theme, scheme)))
          .join('\n')
      : ''
  );
}

export function applyTheme(
  root: HTMLElement,
  overrides: UiThemeOverrides | null,
  scheme: Scheme
): void {
  const names = new Set([
    ...Object.keys(themeVars(DEFAULT_THEME, 'light')),
    ...Object.keys(themeVars(DEFAULT_THEME, 'dark'))
  ]);
  for (const name of names) root.style.removeProperty(name);
  const theme = overrides && resolveTheme(overrides);
  if (root === root.ownerDocument.documentElement) applyToAreas(root.ownerDocument, theme);
  if (!theme) return;
  for (const [name, value] of Object.entries(themeVars(theme, scheme))) {
    root.style.setProperty(name, value);
  }
}
