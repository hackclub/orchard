export type Part = 'icon' | 'title' | 'status';

export const partKey = (part: Part, name: string) => `${part}:${name.trim()}`;
