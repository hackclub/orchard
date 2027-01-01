import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CHECKS, type Check, type Finding } from './checks.ts';

export const WIDTHS = [1440, 1180, 1024, 900, 768, 375, 320] as const;
export const SCHEMES = ['dark', 'light'] as const;
export const HEIGHT = 900;
export const SHARDS = 16;
export const REPORTS = [
  'stress',
  'chrome',
  ...Array.from({ length: SHARDS }, (_, i) => `pages-${i}`)
];
export const KNOWN = resolve(import.meta.dirname, 'known.txt');

export type Scheme = (typeof SCHEMES)[number];
export type Seen = Finding & { path: string; mode: string };
export type Line = {
  check: Check;
  path: string;
  at: string;
  count: number;
  widths: string[];
  schemes: string[];
};

const order = Object.keys(CHECKS);
const idOf = ({ check, path, at }: Pick<Line, 'check' | 'path' | 'at'>) =>
  `${check} | ${path} | ${at}`;

const inOrder = (a: Line, b: Line) =>
  order.indexOf(a.check) - order.indexOf(b.check) ||
  a.path.localeCompare(b.path, 'en') ||
  a.at.localeCompare(b.at, 'en');

export function group(all: Seen[]) {
  const lines = new Map<string, Line & { sample: Seen }>();
  const counts = new Map<string, number>();
  for (const one of all) {
    const id = idOf(one);
    const [width, scheme] = one.mode.split(' ');
    const { check, path, at } = one;
    const line = lines.get(id) ?? {
      check,
      path,
      at,
      count: 0,
      widths: [],
      schemes: [],
      sample: one
    };
    const now = (counts.get(`${id} | ${one.mode}`) ?? 0) + 1;
    counts.set(`${id} | ${one.mode}`, now);
    line.count = Math.max(line.count, now);
    if (!line.widths.includes(width)) line.widths.push(width);
    if (!line.schemes.includes(scheme)) line.schemes.push(scheme);
    lines.set(id, line);
  }
  const by = (list: readonly (string | number)[]) => (a: string, b: string) =>
    list.map(String).indexOf(a) - list.map(String).indexOf(b);
  for (const line of lines.values()) {
    line.widths.sort(by(WIDTHS));
    line.schemes.sort(by(SCHEMES));
  }
  return [...lines.values()].sort(inOrder);
}

export function merge(runs: ReturnType<typeof group>[]) {
  const lines = new Map<string, ReturnType<typeof group>[number]>();
  for (const line of runs.flat()) {
    const known = lines.get(idOf(line));
    if (!known) lines.set(idOf(line), line);
    else {
      known.count = Math.max(known.count, line.count);
      known.widths = WIDTHS.map(String).filter((width) =>
        [...known.widths, ...line.widths].includes(width)
      );
      known.schemes = SCHEMES.filter((scheme) =>
        [...known.schemes, ...line.schemes].includes(scheme)
      );
    }
  }
  return [...lines.values()].sort(inOrder);
}

export const write = (line: Line) =>
  `${idOf(line)} | ${line.count} | ${line.widths.join(' ')} | ${line.schemes.join(' ')}`;

export function read(text: string) {
  const known = new Map<string, Line>();
  for (const [n, row] of text.split('\n').entries()) {
    if (!row.trim()) continue;
    const parts = row.split(' | ');
    const [check, path, at, count, widths, schemes] = parts;
    if (parts.length !== 6 || !order.includes(check) || !(Number(count) > 0))
      throw new Error(`known.txt:${n + 1} is not a finding: ${row}`);
    const line = {
      check: check as Check,
      path,
      at,
      count: Number(count),
      widths: widths.split(' '),
      schemes: schemes.split(' ')
    };
    known.set(idOf(line), line);
  }
  return known;
}

export function unknown(all: Seen[], known = read(readFileSync(KNOWN, 'utf8'))) {
  const fresh = new Map<string, string>();
  const counts = new Map<string, number>();
  for (const one of all) {
    const id = idOf(one);
    const [width, scheme] = one.mode.split(' ');
    const now = (counts.get(`${id} | ${one.mode}`) ?? 0) + 1;
    counts.set(`${id} | ${one.mode}`, now);
    const line = known.get(id);
    const listed = line?.widths.includes(width) && line.schemes.includes(scheme);
    if ((listed && now <= line!.count) || fresh.has(id)) continue;
    const more = listed ? ` (${now} of them, ${line!.count} known)` : '';
    fresh.set(id, `${one.check} | ${one.path} | ${one.mode} | ${one.at} | ${one.detail}${more}`);
  }
  return [...fresh.values()];
}
