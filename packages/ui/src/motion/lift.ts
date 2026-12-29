import { LIFT, LIFT_GROWTH, type LiftKind, type PressKind } from '../tokens/springs';

export function liftScale(kind: LiftKind, width: number, height: number) {
  const longest = Math.max(width, height);
  if (!(longest > 0)) return LIFT[kind].scale;
  return Math.min(LIFT[kind].scale, 1 + (2 * LIFT_GROWTH) / longest);
}

export function lift(kind: LiftKind) {
  return (el: HTMLElement) => {
    el.dataset.lift = kind;
    const sized = new ResizeObserver(() => {
      el.style.setProperty('--lift-cap', String(liftScale(kind, el.offsetWidth, el.offsetHeight)));
    });
    sized.observe(el);
    return () => {
      sized.disconnect();
      delete el.dataset.lift;
      el.style.removeProperty('--lift-cap');
    };
  };
}

export function press(kind: PressKind) {
  return (el: HTMLElement) => {
    el.dataset.press = kind;
    return () => {
      delete el.dataset.press;
    };
  };
}
