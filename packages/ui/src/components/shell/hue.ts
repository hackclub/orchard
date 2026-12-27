export const APP_HUES = ['blue', 'green', 'amber', 'neutral'] as const;
export const LETTER_HUES = ['accent', 'blue', 'green', 'amber', 'red'] as const;

export function hueOf<const T extends readonly string[]>(name: string, hues: T): T[number] {
  let hash = 2166136261;
  for (const char of name) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return hues[hash % hues.length];
}
