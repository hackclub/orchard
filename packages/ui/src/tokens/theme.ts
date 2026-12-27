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
    sans: "'Allo', ui-sans-serif, system-ui, sans-serif",
    mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace"
  }
};

const RADII = {
  'mark-sm': 0.3125,
  mark: 0.375,
  'control-sm': 0.5,
  control: 0.625,
  'control-lg': 0.75,
  card: 0.875,
  panel: 1.125,
  widget: 1.375,
  sheet: 1.75,
  floor: 0.25,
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
    block(':root', themeVars(theme, 'light')),
    '',
    block(':root.dark', themeVars(theme, 'dark')),
    ''
  ].join('\n');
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
  if (!overrides) return;
  for (const [name, value] of Object.entries(themeVars(resolveTheme(overrides), scheme))) {
    root.style.setProperty(name, value);
  }
}
