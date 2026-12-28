import type { TransitionConfig } from 'svelte/transition';
import { arrive, depart } from '../../motion/index';

const frozen = new WeakMap<HTMLElement, string>();
const lists = new WeakMap<Element, string>();

function columnsOf(node: HTMLElement) {
  const own = getComputedStyle(node).gridTemplateColumns;
  const list = node.parentElement;
  if (!list || !own.startsWith('subgrid')) return own;
  const known = lists.get(list);
  if (known !== undefined) return known;
  const shared = getComputedStyle(list).gridTemplateColumns;
  lists.set(list, shared);
  queueMicrotask(() => lists.delete(list));
  return shared;
}

export function arriveRow(node: HTMLElement): TransitionConfig {
  const before = frozen.get(node);
  if (before !== undefined) {
    node.style.gridTemplateColumns = before;
    frozen.delete(node);
  }
  return arrive(node);
}

export function departRow(node: HTMLElement) {
  const columns = columnsOf(node);
  const leave = depart(node);
  if (!frozen.has(node)) frozen.set(node, node.style.gridTemplateColumns);
  node.style.gridTemplateColumns = columns;
  return leave;
}
