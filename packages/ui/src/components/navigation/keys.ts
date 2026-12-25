export type Orientation = 'horizontal' | 'vertical';

export function nextIndex(
  key: string,
  current: number,
  count: number,
  orientation: Orientation,
  disabled: (index: number) => boolean = () => false
): number | null {
  if (count === 0) return null;
  const [back, forward] =
    orientation === 'horizontal' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
  let step: number;
  let at: number;
  if (key === forward) [step, at] = [1, current + 1];
  else if (key === back) [step, at] = [-1, current < 0 ? count - 1 : current - 1];
  else if (key === 'Home') [step, at] = [1, 0];
  else if (key === 'End') [step, at] = [-1, count - 1];
  else return null;
  for (let tries = 0; tries < count; tries++) {
    const index = (at + count) % count;
    if (!disabled(index)) return index;
    at = index + step;
  }
  return null;
}

export function uniqueKeys(values: string[]): string[] {
  const seen = new Map<string, number>();
  return values.map((value) => {
    const times = seen.get(value) ?? 0;
    seen.set(value, times + 1);
    return times ? `${value} ${times}` : value;
  });
}
