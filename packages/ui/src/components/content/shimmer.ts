const NAME = 'shimmer';

const bones = new Set<HTMLElement>();
let frame = 0;

function join(root: Element | Document) {
  const animations =
    root instanceof Document ? root.getAnimations() : root.getAnimations({ subtree: true });
  for (const animation of animations)
    if ((animation as CSSAnimation).animationName === NAME && animation.startTime !== 0)
      animation.startTime = 0;
}

function place() {
  const lefts = [...bones].map((bone) => [bone, bone.getBoundingClientRect().left] as const);
  for (const [bone, left] of lefts) bone.style.setProperty('--shimmer-x', `${-left}px`);
}

function settle() {
  cancelAnimationFrame(frame);
  frame = 0;
  place();
  join(document);
}

function soon() {
  frame ||= requestAnimationFrame(settle);
}

function heard(event: AnimationEvent) {
  if (event.animationName === NAME) soon();
}

export function keepPhase(layer: HTMLElement) {
  join(layer);
}

export function shimmer(bone: HTMLElement) {
  if (!bones.size) {
    document.addEventListener('animationstart', heard);
    document.addEventListener('animationiteration', heard);
    window.addEventListener('resize', soon);
  }
  bones.add(bone);
  soon();
  return () => {
    bones.delete(bone);
    if (bones.size) return;
    cancelAnimationFrame(frame);
    frame = 0;
    document.removeEventListener('animationstart', heard);
    document.removeEventListener('animationiteration', heard);
    window.removeEventListener('resize', soon);
  };
}
