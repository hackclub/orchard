import type { DropdownOption } from '../../../contracts';

function rank(option: DropdownOption, needle: string) {
  if (option.description?.toLowerCase() === needle) return 0;
  const words = option.label.toLowerCase().split(/[^\p{L}\p{N}]+/u);
  return words.some((word) => word.startsWith(needle)) ? 1 : 2;
}

export function matching(options: DropdownOption[], typed: string): DropdownOption[] {
  const needle = typed.trim().toLowerCase();
  if (!needle) return options;
  return options
    .filter(
      ({ label, description }) =>
        label.toLowerCase().includes(needle) || description?.toLowerCase().includes(needle)
    )
    .map((option, at) => ({ option, at, rank: rank(option, needle) }))
    .sort((a, b) => a.rank - b.rank || a.at - b.at)
    .map(({ option }) => option);
}

export function nextEnabled(options: DropdownOption[], from: number, step: 1 | -1) {
  const count = options.length;
  for (let i = 0; i < count; i++) {
    const at = (((from + step * i) % count) + count) % count;
    if (!options[at].disabled) return at;
  }
  return -1;
}
