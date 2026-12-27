import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const TOKENS = join(import.meta.dirname, '..', 'src', 'tokens');

export type Rule = { selector: string; decls: Record<string, string> };

export function readToken(file: string): string {
  return readFileSync(join(TOKENS, file), 'utf8');
}

export function parseRules(css: string): Rule[] {
  const rules: Rule[] = [];
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const walk = (body: string) => {
    let depth = 0;
    let start = 0;
    let head = '';
    for (let i = 0; i < body.length; i++) {
      const ch = body[i];
      if (ch === '{') {
        if (depth === 0) {
          head = body.slice(start, i).trim();
          start = i + 1;
        }
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0) {
          const inner = body.slice(start, i);
          if (head.startsWith('@media') || head.startsWith('@supports')) walk(inner);
          else if (!head.startsWith('@')) {
            const decls = parseDecls(inner);
            for (const selector of head.split(/,\s*(?![^()]*\))/)) rules.push({ selector, decls });
          }
          start = i + 1;
        }
      }
    }
  };
  walk(stripped);
  return rules;
}

export function mediaRules(css: string, query: string): Rule[] {
  const rules: Rule[] = [];
  const head = `@media (${query}) {`;
  for (let at = css.indexOf(head); at >= 0; at = css.indexOf(head, at + 1)) {
    const open = at + head.length;
    let end = open;
    for (let depth = 1; depth > 0; end++) {
      if (css[end] === '{') depth++;
      if (css[end] === '}') depth--;
    }
    rules.push(...parseRules(css.slice(open, end - 1)));
  }
  return rules;
}

function parseDecls(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  let depth = 0;
  let start = 0;
  const flush = (end: number) => {
    const piece = body.slice(start, end).trim();
    const colon = piece.indexOf(':');
    if (colon > 0 && piece.startsWith('--')) {
      out[piece.slice(0, colon).trim()] = piece
        .slice(colon + 1)
        .replace(/\s+/g, ' ')
        .replace(/!important$/, '')
        .trim();
    }
  };
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '(') depth++;
    else if (body[i] === ')') depth--;
    else if (body[i] === ';' && depth === 0) {
      flush(i);
      start = i + 1;
    }
  }
  flush(body.length);
  return out;
}

export function scopeVars(rules: Rule[], selector: string): Record<string, string> {
  return Object.assign({}, ...rules.filter((r) => r.selector === selector).map((r) => r.decls));
}

export function resolve(
  value: string,
  vars: Record<string, string>,
  seen = new Set<string>()
): string {
  return value.replace(
    /var\((--[\w-]+)(?:,\s*((?:[^()]|\([^()]*\))+))?\)/g,
    (_, name: string, fallback?: string) => {
      if (seen.has(name)) return '';
      const next = vars[name];
      if (next === undefined) return fallback ? resolve(fallback, vars, seen) : `var(${name})`;
      return resolve(next, vars, new Set([...seen, name]));
    }
  );
}

export function references(
  value: string,
  vars: Record<string, string>,
  seen = new Set<string>()
): Set<string> {
  const out = new Set<string>();
  for (const match of value.matchAll(/var\((--[\w-]+)/g)) {
    const name = match[1];
    if (seen.has(name)) continue;
    out.add(name);
    if (vars[name] !== undefined) {
      for (const r of references(vars[name], vars, new Set([...seen, name]))) out.add(r);
    }
  }
  return out;
}
