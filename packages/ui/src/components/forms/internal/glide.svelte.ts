import { untrack } from 'svelte';
import { drive, motionLevel } from '../../../motion/index';
import { plateTransform } from '../../../motion/group';
import { EASE, REDUCED } from '../../../tokens/springs';

const STRETCH_SPEED = 600;
const STRETCH_CAP = 0.4;
const STRETCH_GAIN = 0.12;
const SAME_PLACE = 1;

export function glide(active: () => HTMLElement | null | undefined, gain = STRETCH_GAIN) {
  return (mark: HTMLElement) => {
    const track = mark.parentElement;
    if (!track) return;
    let target = { left: 0, top: 0, width: 0, height: 0 };
    let placed = false;

    const motion = drive({ ...target }, (box) => {
      if (!target.width || !target.height) return;
      const speed = motion.velocities();
      const along = (v: number) => 1 + Math.min(STRETCH_CAP, Math.abs(v) / STRETCH_SPEED) * gain;
      const width = (box.width * along(speed.left)) / along(speed.top);
      const height = (box.height * along(speed.top)) / along(speed.left);
      mark.style.transform = plateTransform(
        {
          left: box.left - (width - box.width) / 2,
          top: box.top - (height - box.height) / 2,
          width,
          height
        },
        target
      );
    });

    const place = (animated: boolean) => {
      const el = active();
      if (!el || !el.offsetWidth) {
        mark.style.opacity = '0';
        placed = false;
        return;
      }
      const from = { ...motion.values };
      const next = {
        left: el.offsetLeft,
        top: el.offsetTop,
        width: el.offsetWidth,
        height: el.offsetHeight
      };
      const moved = (Object.keys(next) as (keyof typeof next)[]).some(
        (side) => Math.abs(next[side] - target[side]) > SAME_PLACE
      );
      if (placed && !animated && !moved) return;
      target = next;
      mark.style.opacity = '1';
      mark.style.width = `${target.width}px`;
      mark.style.height = `${target.height}px`;
      const level = motionLevel();
      if (placed && animated && level === 'full') {
        motion.to(target, 'glide', Math.hypot(target.left - from.left, target.top - from.top));
        mark.style.transform = plateTransform(motion.values, target);
        return;
      }
      motion.stop();
      motion.jump(target);
      if (placed && animated && level === 'reduced')
        mark.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: REDUCED.spring,
          easing: EASE.inOut
        });
      placed = true;
    };

    $effect(() => {
      active();
      untrack(() => place(true));
    });

    const sizes = new ResizeObserver(() => place(false));
    sizes.observe(track);
    return () => {
      sizes.disconnect();
      motion.stop();
    };
  };
}
