import { shortcutCaps } from '@orchardlabs/ui';

const APPLE = ['⌘', '⇧', '⌥', '⌃'];

export function capsOf(shortcut: string): string {
  const caps = shortcutCaps(shortcut);
  return caps.join(APPLE.includes(caps[0]) ? '' : ' ');
}
