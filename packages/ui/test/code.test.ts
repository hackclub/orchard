import { describe, expect, it } from 'vitest';
import { ansiParts, stripAnsi } from '../src/components/data/ansi';
import { parseDiff, tokenizeDiff } from '../src/components/data/diff';
import { actionWidth, fitActions } from '../src/components/data/log-fit';
import {
  filterLines,
  lineLevel,
  NO_FILTERS,
  parseLogs,
  pieces,
  plainText
} from '../src/components/data/log';
import { tokenize } from '../src/components/data/syntax';
import type { LogAction } from '../src/components/data/types';

describe('diffs', () => {
  it('numbers both sides of a hunk and drops the signs', () => {
    const lines = parseDiff('@@ -4,3 +4,4 @@ total\n a\n-b\n+c\n+d\n e');
    expect(lines).toEqual([
      { kind: 'meta', text: '@@ -4,3 +4,4 @@ total', number: null },
      { kind: 'same', text: 'a', number: 4 },
      { kind: 'removed', text: 'b', number: 5 },
      { kind: 'added', text: 'c', number: 5 },
      { kind: 'added', text: 'd', number: 6 },
      { kind: 'same', text: 'e', number: 7 }
    ]);
  });

  it('reads a removed line that starts with dashes as code', () => {
    const kinds = parseDiff('--- a/q.sql\n+++ b/q.sql\n@@ -1 +1 @@\n--- old\n+-- new').map(
      ({ kind }) => kind
    );
    expect(kinds).toEqual(['meta', 'meta', 'meta', 'removed', 'added']);
  });
});

describe('cut diffs', () => {
  it('starts a new hunk even when the last one promised more lines', () => {
    const lines = parseDiff('@@ -1,9 +1,9 @@\n a\n@@ -40 +40 @@\n b');
    expect(lines.map(({ kind, number }) => [kind, number])).toEqual([
      ['meta', null],
      ['same', 1],
      ['meta', null],
      ['same', 40]
    ]);
  });
});

describe('keys', () => {
  const keys = (code: string, language: 'yaml' | 'css') =>
    tokenize(code, language)
      .flat()
      .filter(({ kind }) => kind === 'key')
      .map(({ text }) => text);

  it('finds a key behind spaces, a dash and quotes', () => {
    expect(keys('a: 1\n  - my key : 2\n\t"b c": 3\n- http://x', 'yaml')).toEqual([
      'a',
      'my key',
      '"b c"'
    ]);
    expect(keys('  color: red', 'css')).toEqual(['color']);
  });

  it.each([
    ['spaces', ' '.repeat(20_000)],
    ['spaces before a word', `${' '.repeat(20_000)}x`],
    ['spaces after a word', `x${' '.repeat(20_000)}x`],
    ['spaces after a dash', `- ${' '.repeat(20_000)}x`],
    ['words', 'a  '.repeat(20_000)]
  ])('reads a long line of %s quickly', (_, line) => {
    const started = performance.now();
    const tokens = tokenize(line, 'yaml');
    expect(performance.now() - started).toBeLessThan(500);
    expect(
      tokens
        .flat()
        .map(({ text }) => text)
        .join('')
    ).toBe(line);
  });
});

describe('diff colors', () => {
  const kinds = (code: string) =>
    tokenizeDiff(parseDiff(code), 'typescript').map((line) => line.map(({ kind }) => kind));

  it('reads each side on its own, one hunk at a time', () => {
    const lines = kinds(
      '@@ -1,2 +1,2 @@ a /* b\n-/* old\n+const a = 1;\n const b = 2;\n@@ -9 +9 @@\n const c = 3;'
    );
    expect(lines[1]).toEqual(['comment']);
    for (const at of [2, 3, 5]) expect(lines[at]).toContain('keyword');
    expect(lines[0]).toEqual([null]);
  });
});

describe('terminal colors', () => {
  const esc = String.fromCharCode(27);

  it('reads the 256 and the full color forms', () => {
    const [orange, exact, red] = ansiParts(
      `${esc}[38;5;208morange${esc}[1;38;2;10;200;30mexact${esc}[0;38;5;1mred`
    );
    expect(orange).toEqual({ text: 'orange', color: expect.stringContaining('#ff8700') });
    expect(exact).toEqual({
      text: 'exact',
      color: expect.stringContaining('#0ac81e'),
      bold: true
    });
    expect(red).toEqual({ text: 'red', tone: 'red' });
  });

  it('tints a fill and keeps the text on it in the text color', () => {
    const [part] = ansiParts(`${esc}[38;5;208;48;2;0;0;255mon blue`);
    expect(part).toEqual({
      text: 'on blue',
      fill: 'color-mix(in oklab, #0000ff 25%, transparent)'
    });
  });

  it('does not read past a broken color', () => {
    expect(ansiParts(`${esc}[38;5mtext`)).toEqual([{ text: 'text' }]);
    expect(ansiParts(`${esc}[38;2;;;mtext`)).toEqual([{ text: 'text' }]);
  });

  it('keeps a color open over the next lines until it is reset', () => {
    const lines = parseLogs(`${esc}[31mone\ntwo${esc}[0m\nthree`);
    const tones = lines.map(({ text }) => ansiParts(text)[0].tone);
    expect(tones).toEqual(['red', 'red', undefined]);
    expect(plainText(lines)).toBe('one\ntwo\nthree');
  });

  it('reads the time of a line that goes on with a color', () => {
    const [line] = parseLogs(`2026-01-15T00:00:02.015Z ${esc}[43m WARN ${esc}[0m big chunk`);
    expect(line.time).toBe(Date.parse('2026-01-15T00:00:02.015Z'));
    expect(plainText([line])).toBe('2026-01-15T00:00:02.015Z  WARN  big chunk');
  });

  it('shows a link as its text, and only links to the web', () => {
    const link = (href: string) => `${esc}]8;;${href}${esc}\\docs${esc}]8;;${esc}\\ end`;
    expect(stripAnsi(link('https://example.com'))).toBe('docs end');
    expect(ansiParts(link('https://example.com'))[0].href).toBe('https://example.com');
    expect(ansiParts(link('javascript:alert(1)'))[0].href).toBeUndefined();
  });
});

describe('log lines', () => {
  it('splits a huge line of numbers or commas quickly', () => {
    const long = `[${'1,2,3,'.repeat(40_000)}]${',;'.repeat(20_000)}`;
    const from = performance.now();
    expect(pieces(long).length).toBeGreaterThan(0);
    expect(performance.now() - from).toBeLessThan(500);
  });

  it.each([
    'Retrying in 30 s, attempt 2 of 5',
    'at onTimeout (node:internal/tls/wrap:1021:14)',
    '注文 80214 を受け付けました',
    '',
    `Rejected ${'x'.repeat(4000)}`
  ])('gives back the text it was given: %s', (text) => {
    expect(
      pieces(text)
        .map((piece) => piece.text)
        .join('')
    ).toBe(text);
  });

  it('keeps a number with its unit and a position with its file', () => {
    const whole = (text: string) =>
      pieces(text)
        .filter((piece) => piece.whole)
        .map((piece) => piece.text);
    expect(whole('again in 30 s').join('|')).toContain('30 s');
    expect(pieces('(node:internal/tls/wrap:1021:14)').map(({ text }) => text)).toContain(
      'wrap:1021:14)'
    );
  });

  it('moves a stamped level into its column, and copies it back', () => {
    const text = '2026-01-02T03:04:05.000Z WARN disk is 91% full';
    const [line] = parseLogs(text);
    expect(line).toMatchObject({ level: 'warn', text: 'disk is 91% full' });
    expect(plainText([line])).toBe(text);
  });

  it('copies a line as it was printed, however its words are drawn', () => {
    const text = '2026-01-02T03:04:05.123456789Z info: next at 2026-01-02T06:00:00Z';
    const lines = parseLogs(text);
    const drawn = (words: string) => words.replace(/\d{4}-\S+Z/, '06:00');
    const find = (query: string) => filterLines(lines, { ...NO_FILTERS, query }, drawn);
    expect(plainText(lines)).toBe(text);
    expect(find('at 06:00')).toHaveLength(1);
    expect(plainText(find('at 06:00'))).toBe(text);
    expect(find('nothing')).toHaveLength(0);
  });

  it('knows an info line by its first word only', () => {
    expect(lineLevel({ id: 1, text: 'INFO started' })).toBe('info');
    expect(lineLevel({ id: 2, text: 'asked for info' })).toBeUndefined();
  });
});

describe('toolbar', () => {
  const actions: LogAction[] = [
    { id: 'pod', label: 'Pod', value: '36e8d / web' },
    { id: 'shell', label: 'Shell', named: true },
    { id: 'wrap', label: 'Wrap' },
    { id: 'copy', label: 'Copy' }
  ];
  const room = { lead: 60, tools: 0, search: true, expand: true };

  it('shows more as it widens, and never drops an action it has room for', () => {
    const shown = Array.from({ length: 90 }, (_, i) =>
      fitActions(actions, { ...room, width: 200 + i * 10 })
    );
    expect(shown[0]).toBe(0);
    expect(shown.at(-1)).toBe(actions.length);
    for (let i = 1; i < shown.length; i++) expect(shown[i]).toBeGreaterThanOrEqual(shown[i - 1]);
  });

  it('counts long tabs only up to the room they may take', () => {
    const fit = (lead: number) => fitActions(actions.slice(1), { ...room, width: 816, lead });
    expect(fit(384)).toBe(3);
    expect(fit(732)).toBe(fit(384));
  });

  it('gives words more room than an icon', () => {
    expect(actionWidth(actions[1])).toBeGreaterThan(actionWidth(actions[2]));
  });
});

describe('svelte code', () => {
  const code = `<script lang="ts">\n  const a = 1;\n</script>\n\n<Button {a} on={() => a}>Go</Button>`;
  it('colors the script and the markup and loses nothing', () => {
    const lines = tokenize(code, 'svelte');
    expect(lines.map((line) => line.map(({ text }) => text).join('')).join('\n')).toBe(code);
    const kindOf = (text: string) => lines.flat().find((token) => token.text.includes(text))?.kind;
    expect(kindOf('const')).toBe('keyword');
    expect(kindOf('Button')).toBe('tag');
  });
});
