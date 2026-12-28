const THEME = { attributes: true, attributeFilter: ['class', 'style', 'data-scheme'] };
const MEDIA = ['(prefers-color-scheme: dark)', '(prefers-contrast: more)'];

export function onThemeChange(near: Element, run: () => void) {
  const watch = new MutationObserver(run);
  watch.observe(document.documentElement, THEME);
  const island = near.closest('[data-scheme]');
  if (island && island !== document.documentElement) watch.observe(island, THEME);
  const queries = MEDIA.map((query) => matchMedia(query));
  for (const query of queries) query.addEventListener('change', run);
  return () => {
    watch.disconnect();
    for (const query of queries) query.removeEventListener('change', run);
  };
}
