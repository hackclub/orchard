import { depart } from '../../motion/index';

export function departRow(node: HTMLElement) {
  const columns = [...node.children]
    .map((child) => `${child.getBoundingClientRect().width}px`)
    .join(' ');
  const leave = depart(node);
  node.style.gridTemplateColumns = columns;
  return leave;
}
