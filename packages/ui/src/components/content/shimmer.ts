const NAME = 'shimmer';

const bones = new Set<HTMLElement>();
const around = new Map<Element, number>();
let sizes: ResizeObserver | undefined;
let frame = 0;

const named = (animation: Animation) => (animation as CSSAnimation).animationName === NAME;

function join(animations: Animation[]) {
  for (const animation of animations)
    if (named(animation) && animation.startTime !== 0) animation.startTime = 0;
}

function place() {
  const lefts = [...bones].map((bone) => [bone, bone.getBoundingClientRect().left] as const);
  for (const [bone, left] of lefts) bone.style.setProperty('--shimmer-x', `${-left}px`);
}

function carried(animations: Animation[]) {
  return animations.some((animation) => {
    if (animation.playState !== 'running' || named(animation)) return false;
    const effect = animation.effect;
    const target = effect instanceof KeyframeEffect ? effect.target : null;
    if (!target || !around.has(target)) return false;
    return Number.isFinite(effect!.getComputedTiming().endTime);
  });
}

function settle() {
  frame = 0;
  const animations = document.getAnimations();
  join(animations);
  place();
  if (carried(animations)) soon();
}

function soon() {
  frame ||= requestAnimationFrame(settle);
}

function heard(event: AnimationEvent) {
  if (event.animationName === NAME) soon();
}

function carries(event: Event) {
  if (event.target instanceof Document || around.has(event.target as Element)) soon();
}

function watch(bone: HTMLElement) {
  const above: Element[] = [];
  for (let el = bone.parentElement; el; el = el.parentElement) above.push(el);
  for (const el of above) {
    const held = around.get(el) ?? 0;
    around.set(el, held + 1);
    if (!held) sizes?.observe(el);
  }
  return above;
}

function release(above: Element[]) {
  for (const el of above) {
    const held = (around.get(el) ?? 0) - 1;
    if (held > 0) around.set(el, held);
    else {
      around.delete(el);
      sizes?.unobserve(el);
    }
  }
}

function start() {
  sizes = new ResizeObserver(soon);
  document.addEventListener('animationstart', heard);
  document.addEventListener('animationiteration', heard);
  document.addEventListener('transitionrun', carries, true);
  document.addEventListener('transitionend', carries, true);
  document.addEventListener('scroll', carries, { capture: true, passive: true });
  window.addEventListener('resize', soon);
}

function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  around.clear();
  sizes?.disconnect();
  sizes = undefined;
  document.removeEventListener('animationstart', heard);
  document.removeEventListener('animationiteration', heard);
  document.removeEventListener('transitionrun', carries, true);
  document.removeEventListener('transitionend', carries, true);
  document.removeEventListener('scroll', carries, true);
  window.removeEventListener('resize', soon);
}

export function keepPhase(layer: HTMLElement) {
  join(layer.getAnimations({ subtree: true }));
}

export function shimmer(bone: HTMLElement) {
  if (!bones.size) start();
  bones.add(bone);
  const above = watch(bone);
  soon();
  return () => {
    bones.delete(bone);
    release(above);
    if (!bones.size) stop();
  };
}
