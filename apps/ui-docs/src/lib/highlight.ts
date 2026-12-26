export type TokenKind =
  | 'keyword'
  | 'string'
  | 'number'
  | 'literal'
  | 'key'
  | 'tag'
  | 'comment'
  | 'punct';
export type Token = { text: string; kind?: TokenKind };

const KEYWORDS =
  'import|from|export|default|const|let|function|return|if|else|new|type|interface|async|await|typeof|as|of|in|for';

const SCRIPT = new RegExp(
  [
    '(?<comment>//[^\\n]*|/\\*[\\s\\S]*?\\*/)',
    '(?<string>\'(?:\\\\.|[^\'\\\\\\n])*\'|"(?:\\\\.|[^"\\\\\\n])*"|`(?:\\\\.|[^`\\\\])*`)',
    `(?<keyword>(?<![\\w$.])(?:${KEYWORDS})(?![\\w$:])|[#:/@](?:if|each|snippet|render|const|else|attach|html)\\b)`,
    '(?<literal>\\b(?:true|false|null|undefined)\\b|\\$\\w+)',
    '(?<number>\\b\\d[\\d_.]*\\b)',
    '(?<key>[\\w$]+(?=\\s*:(?!:)))',
    '(?<punct>[{}()[\\];,.:?=<>+*/&|!-]+)'
  ].join('|'),
  'g'
);

const MARKUP =
  /(<script[^>]*>)([\s\S]*?)(<\/script>)|(<style[^>]*>)([\s\S]*?)(<\/style>)|<!--[\s\S]*?-->|<\/?[\w.:-]+/g;

const ATTRIBUTE = /\s+|"[^"]*"|'[^']*'|\/?>|=|[\w:@.-]+/y;

function matchBrace(code: string, from: number): number {
  let depth = 0;
  for (let i = from; i < code.length; i++) {
    if (code[i] === '{') depth++;
    else if (code[i] === '}' && --depth === 0) return i + 1;
  }
  return code.length;
}

export function highlightScript(code: string): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  for (const match of code.matchAll(SCRIPT)) {
    if (match.index > at) tokens.push({ text: code.slice(at, match.index) });
    const kind = Object.keys(match.groups!).find((name) => match.groups![name] !== undefined);
    tokens.push({ text: match[0], kind: kind as TokenKind });
    at = match.index + match[0].length;
  }
  if (at < code.length) tokens.push({ text: code.slice(at) });
  return tokens;
}

function highlightText(text: string): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  while (at < text.length) {
    const brace = text.indexOf('{', at);
    if (brace === -1) return [...tokens, { text: text.slice(at) }];
    if (brace > at) tokens.push({ text: text.slice(at, brace) });
    at = matchBrace(text, brace);
    tokens.push(...highlightScript(text.slice(brace, at)));
  }
  return tokens;
}

export function highlight(code: string): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  while (at < code.length) {
    MARKUP.lastIndex = at;
    const match = MARKUP.exec(code);
    if (!match) return [...tokens, ...highlightText(code.slice(at))];
    if (match.index > at) tokens.push(...highlightText(code.slice(at, match.index)));
    at = match.index + match[0].length;
    if (match[0].startsWith('<!--')) {
      tokens.push({ text: match[0], kind: 'comment' });
      continue;
    }
    if (match[1]) {
      tokens.push({ text: match[1], kind: 'tag' }, ...highlightScript(match[2]), {
        text: match[3],
        kind: 'tag'
      });
      continue;
    }
    if (match[4]) {
      tokens.push(
        { text: match[4], kind: 'tag' },
        { text: match[5] },
        { text: match[6], kind: 'tag' }
      );
      continue;
    }
    tokens.push({ text: match[0], kind: 'tag' });
    while (at < code.length) {
      if (code[at] === '{') {
        const end = matchBrace(code, at);
        tokens.push(...highlightScript(code.slice(at, end)));
        at = end;
        continue;
      }
      ATTRIBUTE.lastIndex = at;
      const part = ATTRIBUTE.exec(code)?.[0] ?? code[at];
      at += part.length;
      if (part.endsWith('>')) {
        tokens.push({ text: part, kind: 'tag' });
        break;
      }
      const quoted = part.startsWith('"') || part.startsWith("'");
      const kind = quoted ? 'string' : part === '=' ? 'punct' : part.trim() ? 'key' : undefined;
      tokens.push({ text: part, kind });
    }
  }
  return tokens;
}
