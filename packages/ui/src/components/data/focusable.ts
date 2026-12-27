export function focusable(el: HTMLElement) {
  el.tabIndex = 0;
  return () => el.removeAttribute('tabindex');
}
