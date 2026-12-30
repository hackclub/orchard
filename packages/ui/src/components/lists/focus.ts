const CONTROL =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]';
const LAYER = 'dialog, [popover], [role="dialog"], [role="alertdialog"], [role="menu"]';

const usable = (el: HTMLElement) =>
  el.isConnected &&
  !el.matches(':disabled') &&
  !el.closest('[inert]') &&
  el.checkVisibility({ visibilityProperty: true });

const stays = (item: HTMLElement) => item.isConnected && !item.closest('[inert]');

const showing = (layer: HTMLElement) => layer.isConnected && layer.checkVisibility();

function controlIn(item: HTMLElement, first?: string) {
  const controls = [...item.querySelectorAll<HTMLElement>(CONTROL)];
  if (item.matches(CONTROL)) controls.unshift(item);
  const open = controls.filter((control) => control.tabIndex >= 0 && usable(control));
  return open.find((control) => first && control.matches(first)) ?? open[0];
}

function itemsOf(list: HTMLElement) {
  return [...list.children].flatMap((child) => {
    if (!(child instanceof HTMLElement) || child.matches('[aria-hidden="true"]')) return [];
    if (child.matches('[role="listitem"]')) return [child];
    const rows = [...child.querySelectorAll<HTMLElement>('[role="listitem"]')].filter(
      (row) => row.parentElement?.closest('[data-flow]') === list
    );
    return rows.length ? rows : [child];
  });
}

function waitForRelease() {
  const release = new AbortController();
  const listening = { capture: true, signal: release.signal };
  window.addEventListener('keyup', () => release.abort(), listening);
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.repeat) event.preventDefault();
      else release.abort();
    },
    listening
  );
}

export function keepFocus(rest?: () => HTMLElement | undefined, first?: string) {
  return (list: HTMLElement) => {
    let held: HTMLElement | undefined;
    let control: HTMLElement | undefined;
    let order: HTMLElement[] = [];
    let layer: HTMLElement | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const closing = new MutationObserver(() => closed());

    const forget = () => {
      held = control = layer = undefined;
      order = [];
      closing.disconnect();
    };

    const land = (gone: HTMLElement) => {
      const at = order.indexOf(gone);
      const now = itemsOf(list).filter(stays);
      const near = [
        ...order.slice(at + 1).filter(stays),
        ...order.slice(0, at).filter(stays).reverse(),
        ...now.slice(at),
        ...now.slice(0, at).reverse()
      ];
      for (const item of near) {
        const next = controlIn(item, first);
        if (next) return next;
      }
      const other = rest?.();
      if (other && usable(other)) return other;
      list.tabIndex = -1;
      list.addEventListener('blur', () => list.removeAttribute('tabindex'), { once: true });
      return list;
    };

    const settle = () => {
      if (!held) return;
      if (stays(held)) {
        order = itemsOf(list);
        return;
      }
      if (held.isConnected && held.matches('[aria-hidden="true"]')) {
        forget();
        return;
      }
      if (layer && showing(layer)) return;
      const gone = held;
      const { activeElement } = document;
      const elsewhere =
        activeElement &&
        activeElement !== document.body &&
        !gone.contains(activeElement) &&
        !layer?.contains(activeElement);
      const stands = list.isConnected && !list.closest('[inert]');
      const target = elsewhere ? undefined : stands ? land(gone) : rest?.();
      forget();
      if (!target || (!stands && !usable(target))) return;
      target.focus();
      waitForRelease();
    };

    function closed() {
      if (!layer || showing(layer)) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!layer || showing(layer)) return;
        closing.disconnect();
        settle();
        layer = undefined;
      });
    }

    const focused = ({ target }: FocusEvent) => {
      if (!(target instanceof HTMLElement)) return;
      const item = itemsOf(list).find((each) => each.contains(target));
      if (item) {
        forget();
        held = item;
        control = target;
        order = itemsOf(list);
        return;
      }
      const over = target.closest<HTMLElement>(LAYER);
      if (!held || !over || over.contains(list)) {
        forget();
        return;
      }
      layer = over;
      closing.disconnect();
      closing.observe(document.body, {
        childList: true,
        subtree: true,
        attributeFilter: ['open', 'data-open', 'style']
      });
    };

    const blurred = () => {
      const left = control;
      setTimeout(() => {
        if (!held || control !== left || layer || !document.hasFocus()) return;
        if (document.activeElement === document.body && stays(held) && left && usable(left))
          forget();
      });
    };

    const pressed = ({ target }: PointerEvent) => {
      if (held && !layer && target instanceof Node && !held.contains(target)) forget();
    };

    const changed = new MutationObserver(settle);

    document.addEventListener('focusin', focused);
    document.addEventListener('pointerdown', pressed, true);
    list.addEventListener('focusout', blurred);
    changed.observe(list, { childList: true, subtree: true, attributeFilter: ['inert'] });
    return () => {
      clearTimeout(timer);
      if (changed.takeRecords().length) settle();
      forget();
      changed.disconnect();
      document.removeEventListener('focusin', focused);
      document.removeEventListener('pointerdown', pressed, true);
      list.removeEventListener('focusout', blurred);
    };
  };
}
