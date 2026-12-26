import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { EASE, FADE, REDUCED, SPRINGS, TEMPO, exitSpec, springCurve } from '../src/tokens/springs';
import { DEFAULT_THEME, accentVars, resolveTheme, themeCss } from '../src/tokens/theme';

const TOKENS = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'tokens');
const timed = (ms: number) => `calc(${ms}ms * var(--tempo))`;

function springs(): string {
  const lines: string[] = [':root {', `\t--tempo: ${TEMPO};`];
  for (const [name, value] of Object.entries(EASE)) {
    lines.push(`\t--curve-${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${value};`);
  }
  for (const [name, ms] of Object.entries(FADE)) {
    lines.push(`\t--fade-${name}: ${timed(ms)};`);
  }
  for (const [name, spec] of Object.entries(SPRINGS)) {
    const enter = springCurve(spec, 40, 1);
    const exit = springCurve(exitSpec(spec), 40, 1);
    lines.push(`\t--spring-${name}: ${enter.easing};`);
    lines.push(`\t--spring-${name}-duration: ${timed(enter.durationMs)};`);
    lines.push(`\t--spring-${name}-exit: ${exit.easing};`);
    lines.push(`\t--spring-${name}-exit-duration: ${timed(exit.durationMs)};`);
  }
  lines.push('}', '');
  const reduced = [
    ...Object.keys(FADE).map((name) => `--fade-${name}: ${REDUCED.fade}ms;`),
    ...Object.keys(SPRINGS).flatMap((name) => [
      `--spring-${name}: ease;`,
      `--spring-${name}-duration: ${REDUCED.spring}ms;`,
      `--spring-${name}-exit: ease;`,
      `--spring-${name}-exit-duration: ${REDUCED.spring}ms;`
    ])
  ];
  lines.push('html.motion-reduce {', ...reduced.map((l) => `\t${l}`), '}', '');
  lines.push(
    '@media (prefers-reduced-motion: reduce) {',
    '\t:root {',
    ...reduced.map((l) => `\t\t${l}`),
    '\t}',
    '}',
    ''
  );
  return lines.join('\n');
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
  const block = (selector: string, scheme: 'light' | 'dark') =>
    [
      `${selector} {`,
      ...Object.entries(accentVars(DEFAULT_THEME, scheme)).map(([k, v]) => `\t${k}: ${v};`),
      '}'
    ].join('\n');
  writeFileSync(
    join(TOKENS, 'scales.css'),
    [block(':root', 'light'), '', block(':root.dark', 'dark'), ''].join('\n')
  );
}
