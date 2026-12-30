type Loft = { style: Record<string, string>; popover: string | null; stand?: HTMLElement };

const lofts = new WeakMap<HTMLElement, Loft>();

const KEPT = ['color', 'display', 'overflow', 'padding', 'borderWidth', 'borderStyle'] as const;

const SET = [
  ...KEPT,
  'backgroundColor',
  'borderColor',
  'boxSizing',
  'height',
  'inset',
  'left',
  'margin',
  'maxHeight',
  'maxWidth',
  'position',
  'top',
  'transform',
  'width'
] as const;

export const isLofted = (node: HTMLElement) => lofts.has(node);

function standIn(node: HTMLElement, width: string, height: string) {
  const stand = node.cloneNode(false) as HTMLElement;
  for (const { name } of [...stand.attributes])
    if (name !== 'class' && name !== 'style') stand.removeAttribute(name);
  stand.setAttribute('aria-hidden', 'true');
  stand.dataset.stand = '';
  stand.inert = true;
  Object.assign(stand.style, {
    boxSizing: 'border-box',
    flex: 'none',
    height,
    scale: 'none',
    translate: 'none',
    visibility: 'hidden',
    width
  });
  return stand;
}

export function loft(node: HTMLElement, keepRoom = false) {
  if (lofts.has(node) || !node.isConnected || typeof node.showPopover !== 'function') return false;
  const before = node.getBoundingClientRect();
  const look = getComputedStyle(node);
  const kept = Object.fromEntries(KEPT.map((name) => [name, look[name]]));
  const { backgroundColor, borderColor, position } = look;
  const [width, height] = [`${node.offsetWidth}px`, `${node.offsetHeight}px`];
  const style = Object.fromEntries(SET.map((name) => [name, node.style[name]]));
  const state: Loft = { style, popover: node.getAttribute('popover') };
  if (keepRoom && position !== 'absolute' && position !== 'fixed') {
    state.stand = standIn(node, width, height);
    node.before(state.stand);
  }
  lofts.set(node, state);
  Object.assign(node.style, kept, {
    backgroundColor: `var(--loft-fill, ${backgroundColor})`,
    borderColor,
    boxSizing: 'border-box',
    inset: 'auto',
    left: '0px',
    top: '0px',
    margin: '0',
    maxHeight: 'none',
    maxWidth: 'none',
    position: 'fixed',
    width,
    height
  });
  node.setAttribute('popover', 'manual');
  node.showPopover();
  node.dataset.loft = '';
  const grown = before.width / (node.getBoundingClientRect().width || 1);
  if (before.width && Math.abs(grown - 1) > 0.01) {
    const own = getComputedStyle(node).transform;
    node.style.transform = `scale(${grown.toFixed(4)})${own === 'none' ? '' : ` ${own}`}`;
  }
  const after = node.getBoundingClientRect();
  node.style.left = `${before.left - after.left}px`;
  node.style.top = `${before.top - after.top}px`;
  return true;
}

export function giveRoom(node: HTMLElement) {
  const state = lofts.get(node);
  state?.stand?.remove();
  if (state) state.stand = undefined;
}

export function unloft(node: HTMLElement) {
  const state = lofts.get(node);
  if (!state) return false;
  lofts.delete(node);
  state.stand?.remove();
  if (node.matches(':popover-open')) node.hidePopover();
  if (state.popover === null) node.removeAttribute('popover');
  else node.setAttribute('popover', state.popover);
  Object.assign(node.style, state.style);
  delete node.dataset.loft;
  return true;
}
