export function shifting(root: HTMLElement) {
  const mark = () => {
    const blocks = [...root.children];
    const first = blocks.findIndex((block) => block.querySelector('.view[data-resizing]'));
    blocks.forEach((block, i) => block.toggleAttribute('data-shifting', first !== -1 && i > first));
  };
  const seen = new MutationObserver(mark);
  seen.observe(root, { subtree: true, attributeFilter: ['data-resizing'] });
  return () => seen.disconnect();
}
