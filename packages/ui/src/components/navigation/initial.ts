const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export function initial(name: string): string {
  const [first] = letters.segment(name.trim());
  return first?.segment.toUpperCase() ?? '';
}
