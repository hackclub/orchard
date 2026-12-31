import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  ARRIVE,
  EASE,
  FADE,
  GROW,
  HOVER,
  LIFT,
  LIFT_GROWTH,
  PRESS_DIM,
  NEIGHBOR,
  REDUCED,
  SPRINGS,
  STAGGER,
  TEMPO,
  WASH,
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
  Object.entries(SPRINGS).flatMap(([name, spec]) =>
    spring(
      name,
      'ease',
      `${Math.min(ms, Math.floor(springCurve(spec, 40, 1).durationMs))}ms`,
      'ease',
      `${Math.min(ms, Math.floor(springCurve(exitSpec(spec), 40, 1).durationMs))}ms`
    )
  );

function interaction(): string[] {
  const lines = ['--motion-move: 1;'];
  for (const [kind, spec] of Object.entries(LIFT)) {
    lines.push(
      `--lift-scale-${kind}: ${spec.scale};`,
      `--lift-shadow-${kind}: ${spec.shadow};`,
      `--lift-wash-${kind}: ${spec.wash};`,
      `--press-scale-${kind}: ${spec.press};`
    );
  }
  lines.push(
    `--lift-growth: ${LIFT_GROWTH}px;`,
    `--press-dim: ${PRESS_DIM};`,
    `--wash-hover: ${WASH.hover};`,
    `--wash-press: ${WASH.press};`,
    `--hover-in: ${timed(HOVER.in)};`,
    `--hover-out: ${timed(HOVER.out)};`,
    `--neighbor-dim: ${NEIGHBOR.dim};`,
    `--neighbor-dim-media: ${NEIGHBOR.dimMedia};`,
    `--neighbor-scale: ${NEIGHBOR.scale};`,
    `--neighbor-shift: ${NEIGHBOR.shift}px;`,
    `--neighbor-grace: ${NEIGHBOR.grace}ms;`,
    `--stagger-step: ${timed(STAGGER.step)};`,
    `--stagger-cap: ${STAGGER.cap};`,
    `--stagger-rise: ${STAGGER.rise}px;`,
    `--grow-start: ${GROW.start};`,
    `--grow-start-popover: ${GROW.popover};`,
    `--grow-start-dialog: ${GROW.dialog};`,
    `--grow-drop: ${GROW.drop}px;`,
    `--arrive-start: ${ARRIVE.start};`,
    `--arrive-lag: ${timed(ARRIVE.lag)};`
  );
  return lines;
}

const STILL = ['--motion-move: 0;', '--stagger-step: 0ms;', '--arrive-lag: 0ms;'];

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
  lines.push(...interaction());
  const calm = [
    ...Object.keys(FADE).map((name) => `--fade-${name}: ${REDUCED.fade}ms;`),
    ...reducedSprings(REDUCED.spring),
    `--hover-in: ${REDUCED.fade}ms;`,
    `--hover-out: ${REDUCED.fade}ms;`,
    `--neighbor-grace: ${NEIGHBOR.grace}ms;`,
    ...STILL
  ];
  return [
    ...rule(':root', lines),
    '',
    ...rule(
      '[data-scheme]',
      Object.entries(LIFT).map(([kind, { shadow }]) => `--lift-shadow-${kind}: ${shadow};`)
    ),
    '',
    ...rule('html.motion-reduce', calm),
    '',
    ...rule('html.motion-off', STILL),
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
  return [
    ...block(":root,\n[data-scheme='light']", 'light'),
    '',
    ...block(":root.dark,\n[data-scheme='dark']", 'dark'),
    ''
  ].join('\n');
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
