export function fullText(el: HTMLElement) {
  const update = () => {
    const clipped = el.scrollWidth > el.clientWidth && !el.parentElement?.closest('[title]');
    if (clipped) el.title = el.textContent?.trim() ?? '';
    else el.removeAttribute('title');
  };
  el.addEventListener('pointerenter', update);
  return () => el.removeEventListener('pointerenter', update);
}
