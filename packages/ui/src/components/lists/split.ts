import type { Snippet } from 'svelte';
import type { StatusMeta } from '../../contracts';
import type { HoverAction } from './types';

const SHOWN = 3;

export function splitActions(actions: HoverAction[] = [], menu?: Snippet, touch = false) {
  const shown = actions.slice(0, SHOWN);
  const folded = actions.slice(SHOWN);
  const hasMenu = !!menu || folded.length > 0 || (touch && actions.length > 1);
  return { shown, folded, hasMenu, count: shown.length + (hasMenu ? 1 : 0) };
}

export function needsAttention(status: StatusMeta): boolean {
  return status.kind !== 'success' && status.kind !== 'neutral';
}

export function selectingIn(el: HTMLElement): boolean {
  const selection = window.getSelection();
  return !!selection?.toString().trim() && selection.containsNode(el, true);
}
