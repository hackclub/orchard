export function edges(axis: 'x' | 'y', getContent: () => unknown) {
  return (node: HTMLElement) => {
    const measure = () => {
      const [at, shown, whole] =
        axis === 'x'
          ? [node.scrollLeft, node.clientWidth, node.scrollWidth]
          : [node.scrollTop, node.clientHeight, node.scrollHeight];
      node.toggleAttribute('data-more-start', at > 1);
      node.toggleAttribute('data-more-end', at + shown < whole - 1);
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(node);
    node.addEventListener('scroll', measure, { passive: true });
    $effect(() => {
      getContent();
      measure();
    });
    return () => {
      sizes.disconnect();
      node.removeEventListener('scroll', measure);
    };
  };
}
