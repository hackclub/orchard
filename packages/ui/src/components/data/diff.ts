import { tokenize, type Token } from './syntax';
import type { SyntaxLanguage } from './types';

export type DiffKind = 'added' | 'removed' | 'same' | 'meta';

export interface DiffLine {
  kind: DiffKind;
  text: string;
  number: number | null;
}

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

export function parseDiff(code: string): DiffLine[] {
  const lines = code.replace(/\r?\n$/, '').split(/\r?\n/);
  const whole = !lines.some((line) => HUNK.test(line));
  let before = 1;
  let after = 1;
  let oldLeft = whole ? Infinity : 0;
  let newLeft = whole ? Infinity : 0;
  return lines.map((text): DiffLine => {
    const hunk = oldLeft <= 0 && newLeft <= 0 ? HUNK.exec(text) : null;
    if (hunk) {
      before = Number(hunk[1]);
      after = Number(hunk[3]);
      oldLeft = Number(hunk[2] ?? 1);
      newLeft = Number(hunk[4] ?? 1);
    }
    if (hunk || text.startsWith('\\ ') || (oldLeft <= 0 && newLeft <= 0))
      return { kind: 'meta', text, number: null };
    if (text.startsWith('+')) {
      newLeft--;
      return { kind: 'added', text: text.slice(1), number: after++ };
    }
    oldLeft--;
    if (text.startsWith('-')) return { kind: 'removed', text: text.slice(1), number: before++ };
    newLeft--;
    before++;
    return { kind: 'same', text: text.replace(/^ /, ''), number: after++ };
  });
}

export function tokenizeDiff(
  changes: readonly DiffLine[],
  syntax: SyntaxLanguage | null
): Token[][] {
  const out: Token[][] = changes.map(({ text }) => [{ kind: null, text }]);
  let hunk: number[] = [];
  const flush = () => {
    for (const side of ['removed', 'added'] as const) {
      const at = hunk.filter((i) => changes[i].kind === side || changes[i].kind === 'same');
      if (!at.length) continue;
      const lines = tokenize(at.map((i) => changes[i].text).join('\n'), syntax);
      at.forEach((i, k) => (out[i] = lines[k] ?? []));
    }
    hunk = [];
  };
  changes.forEach(({ kind }, i) => {
    if (kind === 'meta') flush();
    else hunk.push(i);
  });
  flush();
  return out;
}
