const CONTROL =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]';

const stays = (row: HTMLElement) => row.isConnected && !row.closest('[inert]');

function controlIn(row: HTMLElement) {
  return [...row.querySelectorAll<HTMLElement>(CONTROL)].find(
    (control) => control.tabIndex >= 0 && control.checkVisibility({ visibilityProperty: true })
  );
}

function ignoreHeldKey(event: KeyboardEvent) {
  if (event.repeat) event.preventDefault();
}

export function keepFocus() {
  return (list: HTMLElement) => {
    let held: HTMLElement | undefined;
    let order: HTMLElement[] = [];
    let release: ReturnType<typeof setTimeout> | undefined;

    const rows = () =>
      [...list.querySelectorAll<HTMLElement>('[role="listitem"]')].filter(
        (row) => row.parentElement?.closest('[role="list"]') === list
      );
    const rowOf = (target: EventTarget | null) =>
      target instanceof Node ? rows().find((row) => row.contains(target)) : undefined;

    const focused = ({ target }: FocusEvent) => {
      clearTimeout(release);
      held = rowOf(target);
      order = held ? rows() : [];
    };
    const blurred = () => {
      const row = held;
      clearTimeout(release);
      release = setTimeout(() => {
        const { activeElement } = document;
        if (held === row && document.hasFocus() && !row?.contains(activeElement)) held = undefined;
      });
    };

    const land = (row: HTMLElement) => {
      const at = order.indexOf(row);
      const now = rows().filter(stays);
      const near = [
        ...order.slice(at + 1).filter(stays),
        ...order.slice(0, at).filter(stays).reverse(),
        ...now.slice(at),
        ...now.slice(0, at).reverse()
      ];
      for (const next of near) {
        const control = controlIn(next);
        if (control) return control;
      }
      list.tabIndex = -1;
      list.addEventListener('blur', () => list.removeAttribute('tabindex'), { once: true });
      return list;
    };

    const freed = () => list.removeEventListener('keydown', ignoreHeldKey, true);
    const changed = new MutationObserver(() => {
      if (!held) return;
      if (stays(held)) {
        order = rows();
        return;
      }
      const gone = held;
      held = undefined;
      const { activeElement } = document;
      const elsewhere =
        activeElement && activeElement !== document.body && !gone.contains(activeElement);
      if (elsewhere || !list.isConnected || list.closest('[inert]')) return;
      land(gone).focus();
      list.addEventListener('keydown', ignoreHeldKey, true);
      window.addEventListener('keyup', freed, { capture: true, once: true });
    });

    document.addEventListener('focusin', focused);
    list.addEventListener('focusout', blurred);
    changed.observe(list, { childList: true, subtree: true, attributeFilter: ['inert'] });
    return () => {
      clearTimeout(release);
      changed.disconnect();
      freed();
      window.removeEventListener('keyup', freed, true);
      document.removeEventListener('focusin', focused);
      list.removeEventListener('focusout', blurred);
    };
  };
}
