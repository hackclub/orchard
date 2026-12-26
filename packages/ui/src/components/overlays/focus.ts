import { ui } from '../../config.svelte';

const TABBABLE =
  'a[href], button, input, select, textarea, summary, audio[controls], video[controls], [contenteditable=""], [contenteditable="true"], [tabindex]';

const OPEN_FLOAT = '[popover][data-open]:not([role="tooltip"])';

function reachable(el: HTMLElement) {
  if (el.matches(':disabled') || el.closest('[inert]')) return false;
  if (el.getClientRects().length === 0) return false;
  return getComputedStyle(el).visibility !== 'hidden';
}

function groupStop(el: HTMLElement, all: HTMLElement[]) {
  if (!(el instanceof HTMLInputElement) || el.type !== 'radio' || !el.name) return true;
  const group = all.filter(
    (other): other is HTMLInputElement =>
      other instanceof HTMLInputElement &&
      other.type === 'radio' &&
      other.name === el.name &&
      other.form === el.form
  );
  return el === (group.find((radio) => radio.checked) ?? group[0]);
}

export function tabbables(root: HTMLElement) {
  const all = [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(reachable);
  return all.filter((el) => el.tabIndex >= 0 && groupStop(el, all));
}

export function trapTab(event: KeyboardEvent, root: HTMLElement) {
  if (event.key !== 'Tab' || event.defaultPrevented) return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const stops = tabbables(root);
  if (stops.length === 0) {
    event.preventDefault();
    root.focus();
    return;
  }
  const active = document.activeElement;
  const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
  const outside = active === root || !root.contains(active);
  if (active !== edge && !outside) return;
  event.preventDefault();
  (event.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
}

export function hasOpenFloat(root: HTMLElement) {
  return root.querySelector(OPEN_FLOAT) !== null;
}

export function openerOf(el: Element | null): HTMLElement | null {
  let from = el;
  for (;;) {
    const float: Element | null = from?.closest('[popover]') ?? null;
    if (!float?.id) break;
    const trigger = document.querySelector(`[popovertarget="${CSS.escape(float.id)}"]`);
    if (!trigger || trigger === from) break;
    from = trigger;
  }
  return from instanceof HTMLElement && from !== document.body ? from : null;
}

export function restoreFocus(opener: HTMLElement | null) {
  if (!opener?.isConnected) return;
  const active = document.activeElement;
  if (active && active !== document.body && reachable(active as HTMLElement)) return;
  opener.focus({ preventScroll: true });
}

export function landFocus(root: HTMLElement) {
  const landed = document.activeElement;
  if (landed && root.contains(landed) && landed.matches('input, textarea, select')) return;
  const first = ui.refined ? root.querySelector<HTMLElement>('[data-focus-first]') : null;
  (first ?? root).focus({ preventScroll: true });
}
