import { MediaQuery, createSubscriber } from 'svelte/reactivity';
import type { Contrast } from '@orchardlabs/ui/tokens';

const more = new MediaQuery('prefers-contrast: more');
const watch = createSubscriber((update) => {
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, { attributeFilter: ['class'] });
  return () => observer.disconnect();
});

export function activeContrast(): Contrast {
  watch();
  const picked =
    typeof document !== 'undefined' && document.documentElement.classList.contains('contrast-high');
  return picked || more.current ? 'high' : 'default';
}
