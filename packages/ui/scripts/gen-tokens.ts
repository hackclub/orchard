import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  EASE,
  FADE,
  REDUCED,
  REFINED,
  SPRINGS,
  TEMPO,
  exitSpec,
  springCurve
} from '../src/tokens/springs';
import {
  DEFAULT_THEME,
  accentVars,
  resolveTheme,
  themeCss,
  type UiTheme
} from '../src/tokens/theme';

const TOKENS = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'tokens');
const timed = (ms: number) => `calc(${ms}ms * var(--tempo))`;

const REFINED_ON = ':where(.ui-refined)';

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
  return [
    ...rule(':root', lines),
    '',
    ...rule('html.motion-reduce', reducedSprings(REDUCED.spring)),
    ''
  ].join('\n');
}

function refinedSprings(): string {
  const { fade, exitScale, reduced } = REFINED;
  const lines = fades(fade);
  for (const [name, spec] of Object.entries(SPRINGS)) {
    const exit = springCurve(exitSpec(spec, exitScale), 40, 1);
    lines.push(
      `--spring-${name}-exit: ${exit.easing};`,
      `--spring-${name}-exit-duration: ${timed(exit.durationMs)};`
    );
  }
  const calm = [
    ...Object.keys(fade).map((name) => `--fade-${name}: ${reduced.fade}ms;`),
    ...reducedSprings(reduced.spring)
  ];
  return [
    ...rule(`:root${REFINED_ON}`, lines),
    '',
    ...rule(`html.motion-reduce${REFINED_ON}`, calm),
    '',
    '@media (prefers-reduced-motion: reduce) {',
    ...rule(`:root${REFINED_ON}`, calm, '\t'),
    '}',
    ''
  ].join('\n');
}

function scales(theme: UiTheme, on = ''): string {
  const block = (selector: string, scheme: 'light' | 'dark') =>
    rule(
      `${selector}${on}`,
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
    'font-mono': { type: 'string' },
    refined: { type: 'boolean' }
  }
});

if (values.out) {
  const num = (v?: string) => (v === undefined ? undefined : Number(v));
  const theme = resolveTheme({
    accent: { hue: num(values['accent-hue']), vividness: num(values['accent-vividness']) },
    tint: num(values.tint),
    radiusScale: num(values['radius-scale']),
    fonts: { sans: values['font-sans'], mono: values['font-mono'] },
    refined: values.refined
  });
  writeFileSync(resolve(values.out), themeCss(theme));
} else {
  writeFileSync(join(TOKENS, 'springs.css'), springs());
  writeFileSync(join(TOKENS, 'scales.css'), scales(DEFAULT_THEME));
  writeFileSync(join(TOKENS, 'refined', 'springs.css'), refinedSprings());
  writeFileSync(
    join(TOKENS, 'refined', 'scales.css'),
    scales(resolveTheme({ refined: true }), REFINED_ON)
  );
}
