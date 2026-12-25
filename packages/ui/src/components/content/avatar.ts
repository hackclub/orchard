import type { AvatarUser } from '../../contracts';

const firstLetter = (word: string) => [...word][0]?.toUpperCase() ?? '';

export function avatarInitials(user?: AvatarUser | null, seed?: string): string {
  const full = [user?.firstName, user?.lastName].filter(Boolean).join(' ');
  const handle = user?.username || user?.email?.split('@')[0] || seed || '';
  const source = (user?.name || full || handle).trim();
  const words = source.split(/[\s._-]+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  if (!words.length) return '';
  const last = words.length > 1 ? words[words.length - 1] : '';
  return firstLetter(words[0]) + firstLetter(last);
}
