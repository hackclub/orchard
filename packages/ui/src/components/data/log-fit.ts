import type { LogAction } from './types';

const CONTROL = 28;
const GAP = 4;
const FIELD = 176;
const INSET = 8;
const DIGIT = 7.5;
const VALUE_CHROME = 44;
const NAMED_CHROME = 42;
const VALUE_MAX = 208;
const LEAD_SHARE = 0.35;
const LEAD_SPARE = 416;

export function actionWidth(action: LogAction) {
  if (action.value !== undefined)
    return Math.min(VALUE_MAX, VALUE_CHROME + action.value.length * DIGIT);
  return action.named ? NAMED_CHROME + action.label.length * DIGIT : CONTROL;
}

export function fitActions(
  actions: readonly LogAction[],
  room: { width: number; lead: number; tools: number; search: boolean; expand: boolean }
): number {
  if (!room.width) return actions.length;
  const row = room.width - INSET * 2;
  const lead = Math.min(room.lead, Math.max(row * LEAD_SHARE, row - LEAD_SPARE));
  const taken =
    INSET * 2 +
    (lead ? lead + INSET : 0) +
    (room.search ? FIELD + GAP + CONTROL + INSET : 0) +
    (room.tools ? room.tools + GAP : 0) +
    (room.expand ? CONTROL + GAP : 0);
  const widths = actions.map((action) => actionWidth(action) + GAP);
  const free = room.width - taken;
  if (widths.reduce((sum, width) => sum + width, 0) <= free) return actions.length;
  let left = free - CONTROL - GAP;
  let shown = 0;
  while (shown < widths.length && widths[shown] <= left) left -= widths[shown++];
  return shown;
}
