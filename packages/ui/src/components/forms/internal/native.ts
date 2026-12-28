export function setNative(field: HTMLInputElement, value: string) {
  if (field.value === value) return;
  field.value = value;
  announce(field);
}

export function announce(field: HTMLInputElement) {
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
}

export function stepFree(
  { value, min, max }: Pick<HTMLInputElement, 'value' | 'min' | 'max'>,
  dir: 1 | -1
) {
  const now = Number(value);
  const low = min === '' ? -Infinity : Number(min);
  const high = max === '' ? Infinity : Number(max);
  const next = Number((now + dir).toFixed(10));
  if (dir === 1 ? now >= high : now <= low) return value;
  return String(Math.min(high, Math.max(low, next)));
}
