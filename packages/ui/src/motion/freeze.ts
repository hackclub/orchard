let thaw: (() => void) | undefined;

const RAISED = '[popover], dialog';

export function freezePage(on: boolean) {
  if (on === !!thaw) return;
  if (!on) {
    thaw?.();
    thaw = undefined;
    return;
  }
  const paused = new Set<Animation>();
  const hold = (animations: Animation[]) => {
    for (const one of animations) {
      if (!(one instanceof CSSAnimation) || one.playState !== 'running') continue;
      if (one.effect?.getTiming().iterations !== Infinity) continue;
      const target = one.effect instanceof KeyframeEffect ? one.effect.target : null;
      if (!target?.closest('main') || target.closest(RAISED)) continue;
      one.pause();
      paused.add(one);
    }
  };
  const started = (event: AnimationEvent) => {
    if (event.target instanceof Element) hold(event.target.getAnimations({ subtree: true }));
  };
  hold(document.getAnimations());
  document.addEventListener('animationstart', started, true);
  thaw = () => {
    document.removeEventListener('animationstart', started, true);
    for (const one of paused) if (one.playState === 'paused') one.play();
  };
}
