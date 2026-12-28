import { describe, expect, it } from 'vitest';
import { parseDiff } from '../src/components/data/diff';
import { actionWidth, fitActions } from '../src/components/data/log-fit';
import { lineLevel, parseLogs, pieces, plainText } from '../src/components/data/log';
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

describe('log lines', () => {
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
