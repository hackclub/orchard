import { tip } from '../../overlays/tip.svelte';

export const fullText = tip((el) =>
  el.parentElement?.closest('[data-tip]') ? null : el.textContent?.trim()
);
