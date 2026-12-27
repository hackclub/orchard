import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { EASE, FADE, REDUCED, SPRINGS, TEMPO, exitSpec, springCurve } from '../src/tokens/springs';
import {
  DEFAULT_THEME,
  accentVars,
  resolveTheme,
  themeCss,
  type UiTheme
} from '../src/tokens/theme';

const TOKENS = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'tokens');
const timed = (ms: number) => `calc(${ms}ms * var(--tempo))`;

const spring = (name: string, enter: string, enterMs: string, exit: string, exitMs: string) => [
  `--spring-${name}: ${enter};`,
  `--spring-${name}-duration: ${enterMs};`,
  `--spring-${name}-exit: ${exit};`,
  `--spring-${name}-exit-duration: ${exitMs};`
];

const rule = (selector: string, lines: string[], indent = '') => [
  `${indent}${selector} {`,
  ...lines.map((line) => `${indent}\t${line}`),
  `${indent}}`
];

const fades = (values: Record<string, number>) =>
  Object.entries(values).map(([name, ms]) => `--fade-${name}: ${timed(ms)};`);

const reducedSprings = (ms: number) =>
  Object.keys(SPRINGS).flatMap((name) => spring(name, 'ease', `${ms}ms`, 'ease', `${ms}ms`));

function springs(): string {
  const lines = [`--tempo: ${TEMPO};`];
  for (const [name, value] of Object.entries(EASE)) {
    lines.push(`--curve-${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${value};`);
  }
  lines.push(...fades(FADE));
  for (const [name, spec] of Object.entries(SPRINGS)) {
    const enter = springCurve(spec, 40, 1);
    const exit = springCurve(exitSpec(spec), 40, 1);
    lines.push(
      ...spring(name, enter.easing, timed(enter.durationMs), exit.easing, timed(exit.durationMs))
    );
  }
  const calm = [
    ...Object.keys(FADE).map((name) => `--fade-${name}: ${REDUCED.fade}ms;`),
    ...reducedSprings(REDUCED.spring)
  ];
  return [
    ...rule(':root', lines),
    '',
    ...rule('html.motion-reduce', calm),
    '',
    '@media (prefers-reduced-motion: reduce) {',
    ...rule(':root:where(:not(.motion-full))', calm, '\t'),
    '}',
    ''
  ].join('\n');
}

function scales(theme: UiTheme): string {
  const block = (selector: string, scheme: 'light' | 'dark') =>
    rule(
      selector,
      Object.entries(accentVars(theme, scheme)).map(([name, value]) => `${name}: ${value};`)
    );
  return [...block(':root', 'light'), '', ...block(':root.dark', 'dark'), ''].join('\n');
}

const { values } = parseArgs({
  options: {
    out: { type: 'string' },
    'accent-hue': { type: 'string' },
    'accent-vividness': { type: 'string' },
    tint: { type: 'string' },
    'radius-scale': { type: 'string' },
    'font-sans': { type: 'string' },
    'font-mono': { type: 'string' }
  }
});

if (values.out) {
  const num = (v?: string) => (v === undefined ? undefined : Number(v));
  const theme = resolveTheme({
    accent: { hue: num(values['accent-hue']), vividness: num(values['accent-vividness']) },
    tint: num(values.tint),
    radiusScale: num(values['radius-scale']),
    fonts: { sans: values['font-sans'], mono: values['font-mono'] }
  });
  writeFileSync(resolve(values.out), themeCss(theme));
} else {
  writeFileSync(join(TOKENS, 'springs.css'), springs());
  writeFileSync(join(TOKENS, 'scales.css'), scales(DEFAULT_THEME));
}
