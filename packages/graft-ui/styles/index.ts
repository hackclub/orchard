import { css, id } from './css';

if (typeof document !== 'undefined') {
  const loaded = [...document.head.querySelectorAll<HTMLStyleElement>('style[data-graft-ui-css]')];
  if (!loaded.some((style) => style.dataset.graftUiCss === id)) {
    const style = document.createElement('style');
    style.dataset.graftUiCss = id;
    style.textContent = css;
    const last = loaded.at(-1);
    if (last) last.after(style);
    else {
      const graft = document.head.querySelector('style[id^="svelte-"], style[data-graft]');
      document.head.insertBefore(style, graft);
    }
  }
}
