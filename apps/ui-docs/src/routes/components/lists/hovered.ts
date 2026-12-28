export function hovered(selector: string) {
  return (root: HTMLElement) => {
    const frame = requestAnimationFrame(() => {
      const target = root.querySelector(selector);
      target?.dispatchEvent(
        new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })
      );
    });
    return () => cancelAnimationFrame(frame);
  };
}
