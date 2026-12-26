export interface Shortcut {
  key: string;
  mod: boolean;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
}

export type KeyPress = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>;

const SYMBOLS: Record<string, string> = {
  '⌘': 'mod',
  '⌃': 'ctrl',
  '⌥': 'alt',
  '⇧': 'shift',
  '↵': 'enter',
  '⏎': 'enter',
  '⌫': 'backspace'
};

const NAMES: Record<string, string> = {
  cmd: 'mod',
  command: 'mod',
  meta: 'mod',
  control: 'ctrl',
  option: 'alt',
  esc: 'escape',
  return: 'enter',
  space: ' '
};

const CAPS: Record<string, [mac: string, other: string]> = {
  mod: ['⌘', 'Ctrl'],
  ctrl: ['⌃', 'Ctrl'],
  alt: ['⌥', 'Alt'],
  shift: ['⇧', 'Shift'],
  enter: ['↵', 'Enter'],
  escape: ['Esc', 'Esc'],
  backspace: ['⌫', 'Backspace'],
  arrowup: ['↑', '↑'],
  arrowdown: ['↓', '↓'],
  arrowleft: ['←', '←'],
  arrowright: ['→', '→'],
  ' ': ['Space', 'Space']
};

const MODIFIERS = new Set(['mod', 'ctrl', 'alt', 'shift']);

const MAC_ORDER = ['ctrl', 'alt', 'shift', 'mod'];
const OTHER_ORDER = ['mod', 'ctrl', 'alt', 'shift'];

function parts(shortcut: string) {
  const spaced = shortcut.replace(/[⌘⌃⌥⇧↵⏎⌫]/g, (symbol) => ` ${symbol} `);
  return spaced
    .split(/[\s+]+/)
    .filter(Boolean)
    .map((part) => {
      const lower = part.toLowerCase();
      return SYMBOLS[part] ?? NAMES[lower] ?? lower;
    });
}

export function parseShortcut(shortcut: string): Shortcut {
  const list = parts(shortcut);
  return {
    key: list.filter((part) => !MODIFIERS.has(part)).at(-1) ?? '',
    mod: list.includes('mod'),
    ctrl: list.includes('ctrl'),
    alt: list.includes('alt'),
    shift: list.includes('shift')
  };
}

export function matchesShortcut(press: KeyPress, shortcut: string) {
  const want = parseShortcut(shortcut);
  if (!want.key || press.key.toLowerCase() !== want.key) return false;
  if (press.altKey !== want.alt) return false;
  if (press.shiftKey !== want.shift && !(press.shiftKey && /^[^a-z0-9]$/.test(want.key)))
    return false;
  if (want.mod) return press.metaKey || press.ctrlKey;
  return press.ctrlKey === want.ctrl && !press.metaKey;
}

export function typesText(shortcut: string) {
  const { key, mod, ctrl, alt } = parseShortcut(shortcut);
  return !mod && !ctrl && !alt && !/^f\d{1,2}$/.test(key);
}

export function isTextField(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.matches('input, textarea, select');
}

export function isMac() {
  return typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform);
}

export function shortcutCaps(shortcut: string, mac = isMac()) {
  const order = mac ? MAC_ORDER : OTHER_ORDER;
  const rank = (part: string) => (MODIFIERS.has(part) ? order.indexOf(part) : order.length);
  const list = parts(shortcut).sort((a, b) => rank(a) - rank(b));
  if (list.length === 0) return [shortcut.trim()];
  return list.map((part) => {
    const cap = CAPS[part];
    if (cap) return cap[mac ? 0 : 1];
    return part.length === 1 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1);
  });
}
