const worn = new WeakMap<HTMLElement, string[]>();

export const themeScope = (el: Element) => el.closest<HTMLElement>('[data-scheme]');

export function wearTheme(from: Element | null | undefined, layer: HTMLElement) {
  const scope = from ? themeScope(from) : null;
  const names = scope ? [...scope.style].filter((name) => name.startsWith('--')) : [];
  for (const name of worn.get(layer) ?? [])
    if (!names.includes(name)) layer.style.removeProperty(name);
  for (const name of names) layer.style.setProperty(name, scope!.style.getPropertyValue(name));
  worn.set(layer, names);
  if (scope) layer.dataset.scheme = scope.dataset.scheme;
  else delete layer.dataset.scheme;
}

export function followTheme(from: Element, layer: HTMLElement) {
  wearTheme(from, layer);
  const watch = new MutationObserver(() => wearTheme(from, layer));
  for (let el: Element | null = from; el; el = el.parentElement)
    watch.observe(el, { attributeFilter: ['data-scheme', 'style'] });
  return () => watch.disconnect();
}
