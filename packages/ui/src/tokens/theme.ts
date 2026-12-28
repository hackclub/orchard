import { CORNER, TILE, cornerRadius, switcherRadius } from './corner';
import { materialVars } from './materials';
import { generateScales } from './scales';
import {
  DEFAULT_ACCENT,
  DEFAULT_PRESET_ID,
  hueToAngle,
  presetById,
  radiusFor,
  sanitizeSpec,
  type Scheme,
  type ThemeSpec
} from './spec';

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

const base = presetById(DEFAULT_PRESET_ID)!.spec;

export const DEFAULT_THEME: UiTheme = {
  accent: { ...DEFAULT_ACCENT },
  tint: 1,
  radiusScale: 1,
  fonts: {
    sans: "'Allo', 'Allo Fallback', ui-sans-serif, system-ui, sans-serif",
    mono: "'JetBrains Mono', 'JetBrains Mono Fallback', ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace"
  }
};

const sized = (px: number) => cornerRadius(px) / 16;

const RADII = {
  'mark-sm': sized(16),
  mark: sized(TILE.sm),
  'control-sm': sized(28),
  control: sized(32),
  'control-lg': sized(40),
  'tile-sm': sized(TILE.sm),
  'tile-md': sized(TILE.md),
  'tile-lg': (CORNER.card - CORNER.inset) / 16,
  strip: sized(48),
  'switch-sm': switcherRadius(28) / 16,
  switch: switcherRadius(32) / 16,
  'switch-lg': switcherRadius(40) / 16,
  card: CORNER.card / 16,
  panel: CORNER.panel / 16,
  sheet: CORNER.sheet / 16,
  floor: CORNER.floor / 16,
  xs: 0.375,
  sm: 0.5,
  md: 0.625,
  lg: 0.875,
  xl: 1.125,
  '2xl': 1.375
};

const RADIUS_CAPS: Record<string, number> = {
  floor: 0.3125,
  'mark-sm': 0.34375,
  mark: 0.4375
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

export function themeVars(theme: UiTheme, scheme: Scheme): Record<string, string> {
  const scales = accentVars(theme, scheme);
  return {
    ...scales,
    ...materialVars(scales, scheme),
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
