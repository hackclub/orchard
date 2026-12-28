import type { AvatarUser } from '../../contracts';

const firstLetter = (word: string) => word.match(/[\p{L}\p{N}]/u)?.[0].toUpperCase() ?? '';

export function avatarInitials(user?: AvatarUser | null, seed?: string): string {
  const sources = [
    user?.name,
    [user?.firstName, user?.lastName].filter(Boolean).join(' '),
    user?.username,
    user?.email?.split('@')[0],
    seed
  ];
  for (const source of sources) {
    const letters = (source ?? '')
      .split(/[\s._-]+/)
      .map(firstLetter)
      .filter(Boolean);
    if (letters.length) return letters[0] + (letters.length > 1 ? letters[letters.length - 1] : '');
  }
  return '';
}

export function logoSize(size = 32): 'mark' | 'sm' | 'md' | 'lg' | 'xl' {
  if (size <= 24) return 'mark';
  if (size <= 28) return 'sm';
  if (size <= 36) return 'md';
  return size <= 44 ? 'lg' : 'xl';
}
