import { untrack } from 'svelte';
import { ui } from '../../config.svelte';
import type { SpringName } from '../../tokens/springs';
import { hasOpenFloat, openerOf, restoreFocus, trapTab } from './focus';
import { layerMotion, type Pose } from './motion.svelte';
import { scrollKeys } from './scroll';

const layers = new WeakMap<Element, { closing: () => boolean; opener: HTMLElement | null }>();

function currentOpener() {
  const opener = openerOf(document.activeElement);
  const host = opener?.closest('dialog');
  const layer = host ? layers.get(host) : undefined;
  return layer?.closing() ? layer.opener : opener;
}

export function modalLayer(opts: {
  closing: () => boolean;
  onClosed: () => void;
  land: (el: HTMLDialogElement) => void;
  from: (el: HTMLDialogElement) => Pose;
  enter: SpringName;
  leave: SpringName;
  hold?: () => boolean;
  opener?: () => Element | null | undefined;
}) {
  return (node: Element) => {
    const el = node as HTMLDialogElement;
    return untrack(() => {
      const opener = currentOpener() ?? openerOf(opts.opener?.() ?? null);
      layers.set(el, { closing: opts.closing, opener });
      if (!el.open) el.showModal();
      opts.land(el);
      const stop = layerMotion({
        closing: opts.closing,
        enter: opts.enter,
        leave: opts.leave,
        hold: opts.hold,
        from: () => opts.from(el),
        onClosed: () => {
          el.close();
          if (ui.refined) restoreFocus(opener);
          opts.onClosed();
        }
      })(el);
      return () => {
        stop();
        if (ui.refined) queueMicrotask(() => restoreFocus(opener));
      };
    });
  };
}

function bodyOf(root: HTMLElement) {
  const bodies = root.querySelectorAll<HTMLElement>('.ui-scroll-body');
  return [...bodies].find((el) => el.closest('[popover], dialog') === root);
}

export function modalKeys(event: KeyboardEvent, root: HTMLElement | null, escape: () => void) {
  if (!root || event.defaultPrevented || event.isComposing) return;
  if ((event.target as Element).closest('dialog') !== root) return;
  trapTab(event, root);
  if ((event.target as Element).closest('[popover], dialog') === root)
    scrollKeys(event, bodyOf(root));
  if (event.key !== 'Escape' || hasOpenFloat(root)) return;
  event.preventDefault();
  escape();
}
