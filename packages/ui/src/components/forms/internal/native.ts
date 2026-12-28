export function setNative(field: HTMLInputElement, value: string) {
  if (field.value === value) return;
  field.value = value;
  announce(field);
}

export function announce(field: HTMLInputElement) {
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
}
