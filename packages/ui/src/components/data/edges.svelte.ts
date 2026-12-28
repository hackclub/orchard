export class Edges {
  top = $state(false);
  right = $state(false);
  bottom = $state(false);
  left = $state(false);
  barX = $state(0);
  barY = $state(0);

  watch = (el: HTMLElement) => {
    const read = () => {
      this.top = el.scrollTop > 1;
      this.left = el.scrollLeft > 1;
      this.bottom = el.scrollHeight - el.clientHeight - el.scrollTop > 1;
      this.right = el.scrollWidth - el.clientWidth - el.scrollLeft > 1;
      this.barX = el.offsetWidth - el.clientWidth;
      this.barY = el.offsetHeight - el.clientHeight;
    };
    const observer = new ResizeObserver(read);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    el.addEventListener('scroll', read, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', read);
    };
  };
}
