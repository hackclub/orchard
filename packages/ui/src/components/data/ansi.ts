import { ensureContrast, rgbToHex } from '../../tokens/color';

export type AnsiTone = 'red' | 'green' | 'amber' | 'blue' | 'violet' | 'dim';

export interface AnsiPart {
  text: string;
  tone?: AnsiTone;
  color?: string;
  fill?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  href?: string;
}

interface AnsiState {
  color?: string;
  fill?: string;
  flags: ReadonlySet<number>;
}

const ESC = String.fromCharCode(27);
const BEL = String.fromCharCode(7);
const OSC_END = `(?:${BEL}|${ESC}\\\\)`;
const ANSI_RE = new RegExp(`${ESC}\\[[0-9;:?]*[A-Za-z]|${ESC}\\][^${BEL}${ESC}]*${OSC_END}`, 'g');
const CODE_RE = new RegExp(
  `${ESC}\\[([0-9;]*)m|${ESC}\\]8;[^;${BEL}${ESC}]*;([^${BEL}${ESC}]*)${OSC_END}`,
  'g'
);
const LINK_RE = /^https?:\/\//i;
const PLAIN: AnsiState = { flags: new Set() };

const TONES: (AnsiTone | undefined)[] = [
  'dim',
  'red',
  'green',
  'amber',
  'blue',
  'violet',
  'blue',
  undefined
];
const TONE_VARS: Record<AnsiTone, string> = {
  red: '--status-error',
  green: '--status-success',
  amber: '--status-warning',
  blue: '--status-info',
  violet: '--status-deploy',
  dim: '--console-dim'
};
const CUBE = [0, 95, 135, 175, 215, 255];
const DARKEST_LIGHT_ROW = '#cacaca';
const LIGHTEST_DARK_ROW = '#3b3b3b';
const INKS_KEPT = 512;
const inks = new Map<string, string>();

export function stripAnsi(text: string): string {
  return text.includes(ESC) ? text.replace(ANSI_RE, '') : text;
}

function apply(state: AnsiState, params: string): AnsiState {
  let { color, fill } = state;
  const flags = new Set(state.flags);
  const codes = params.split(';');
  for (let i = 0; i < codes.length; i++) {
    const code = Number(codes[i]);
    if (code === 38 || code === 48) {
      const size = codes[i + 1] === '5' ? 3 : codes[i + 1] === '2' ? 5 : 0;
      const parts = codes.slice(i, i + size);
      if (!size || parts.length < size) break;
      i += size - 1;
      if (parts.slice(2).some((part) => !part || Number(part) > 255)) continue;
      if (code === 38) color = parts.join(';');
      else fill = parts.join(';');
    } else if (code === 0) {
      color = fill = undefined;
      flags.clear();
    } else if (code <= 4) flags.add(code);
    else if (code === 22) {
      flags.delete(1);
      flags.delete(2);
    } else if (code === 23 || code === 24) flags.delete(code - 20);
    else if (code === 39) color = undefined;
    else if (code === 49) fill = undefined;
    else if ((code >= 30 && code < 38) || (code >= 90 && code < 98)) color = codes[i];
    else if ((code >= 40 && code < 48) || (code >= 100 && code < 108)) fill = codes[i];
  }
  return { color, fill, flags };
}

function ink(hex: string): string {
  const known = inks.get(hex);
  if (known) return known;
  const [light, dark] = [DARKEST_LIGHT_ROW, LIGHTEST_DARK_ROW].map((row) =>
    ensureContrast(hex, row, 4.5)
  );
  const made = `color-mix(in oklab, ${light} var(--ansi-light), ${dark})`;
  if (inks.size >= INKS_KEPT) inks.clear();
  inks.set(hex, made);
  return made;
}

function paint(code: string | undefined): { tone?: AnsiTone; hex?: string } {
  if (!code) return {};
  const parts = code.split(';').map(Number);
  if (parts.length === 1) return { tone: TONES[parts[0] % 10] };
  let rgb = parts.slice(2);
  if (parts[1] === 5) {
    const at = parts[2];
    if (at < 16) return { tone: TONES[at % 8] };
    if (at > 231) return { tone: 'dim' };
    const cell = at - 16;
    rgb = [CUBE[Math.floor(cell / 36)], CUBE[Math.floor(cell / 6) % 6], CUBE[cell % 6]];
  }
  if (rgb[0] === rgb[1] && rgb[1] === rgb[2]) return { tone: 'dim' };
  const [r, g, b] = rgb.map((part) => part / 255);
  return { hex: rgbToHex({ r, g, b }) };
}

export function ansiParts(text: string): AnsiPart[] {
  if (!text.includes(ESC)) return [{ text }];
  const out: AnsiPart[] = [];
  let state = PLAIN;
  let href: string | undefined;
  let at = 0;
  const push = (part: string) => {
    const clean = stripAnsi(part);
    if (!clean) return;
    const { color, fill, flags } = state;
    const front = fill ? {} : paint(color);
    const back = paint(fill);
    const tone = front.tone ?? (!fill && !front.hex && flags.has(2) ? 'dim' : undefined);
    const ground = back.hex ?? `var(${back.tone ? TONE_VARS[back.tone] : '--console-strong'})`;
    out.push({
      text: clean,
      ...(tone && { tone }),
      ...(front.hex && { color: ink(front.hex) }),
      ...(fill && { fill: `color-mix(in oklab, ${ground} 25%, transparent)` }),
      ...(flags.has(1) && { bold: true }),
      ...(flags.has(3) && { italic: true }),
      ...(flags.has(4) && { underline: true }),
      ...(href && { href })
    });
  };
  for (const code of text.matchAll(CODE_RE)) {
    push(text.slice(at, code.index));
    at = code.index + code[0].length;
    if (code[1] !== undefined) state = apply(state, code[1]);
    else href = LINK_RE.test(code[2]) ? code[2] : undefined;
  }
  push(text.slice(at));
  return out;
}

export function carryAnsi(text: string): string {
  if (!text.includes(ESC)) return '';
  let state = PLAIN;
  for (const code of text.matchAll(CODE_RE))
    if (code[1] !== undefined) state = apply(state, code[1]);
  const open = [...state.flags, state.color, state.fill].filter((code) => code !== undefined);
  return open.length ? `${ESC}[${open.join(';')}m` : '';
}
