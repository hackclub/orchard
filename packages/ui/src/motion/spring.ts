import { SPRINGS, physics, type PhysicalSpring, type SpringName } from '../tokens/springs';
import { pace } from '../motion';

export type SpringState = { value: number; velocity: number };

const MAX_FRAME = 1 / 30;
const FIRST_FRAME = 1 / 60;

export function stepSpring(
  state: SpringState,
  target: number,
  spring: PhysicalSpring,
  seconds: number
): SpringState {
  const { value, velocity } = state;
  if (!(seconds > 0)) return { value, velocity };
  const off = value - target;
  const drag = spring.damping / (2 * spring.mass);
  const pull = spring.stiffness / spring.mass;
  const bend = drag ** 2 - pull;
  const lean = velocity + drag * off;
  if (Math.abs(bend) < pull * 1e-6) {
    const fade = Math.exp(-drag * seconds);
    return {
      value: target + (off + lean * seconds) * fade,
      velocity: (velocity - drag * lean * seconds) * fade
    };
  }
  if (bend < 0) {
    const turn = Math.sqrt(-bend);
    const fade = Math.exp(-drag * seconds);
    const cos = Math.cos(turn * seconds) * fade;
    const sin = (Math.sin(turn * seconds) * fade) / turn;
    return {
      value: target + off * cos + lean * sin,
      velocity: velocity * cos - (pull * off + drag * velocity) * sin
    };
  }
  const split = Math.sqrt(bend);
  const [slow, fast] = [split - drag, -split - drag];
  const a = (velocity - fast * off) / (2 * split);
  const b = off - a;
  const [near, far] = [a * Math.exp(slow * seconds), b * Math.exp(fast * seconds)];
  return { value: target + near + far, velocity: slow * near + fast * far };
}

export function atRest(state: SpringState, target: number, precision = 0.01) {
  return Math.abs(state.value - target) < precision && Math.abs(state.velocity) < precision * 20;
}

export type Drive<K extends string> = {
  readonly values: Record<K, number>;
  velocities(): Record<K, number>;
  moving(): boolean;
  to(targets: Partial<Record<K, number>>, name: SpringName, distance?: number): void;
  jump(values: Partial<Record<K, number>>): void;
  kick(velocities: Partial<Record<K, number>>): void;
  stop(): void;
};

export function drive<K extends string>(
  initial: Record<K, number>,
  paint: (values: Record<K, number>, moving: boolean) => void,
  precision = 0.01
): Drive<K> {
  const keys = Object.keys(initial) as K[];
  const values = { ...initial };
  const targets = { ...initial };
  const speeds = Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
  let spring = physics(SPRINGS.glide);
  let frame = 0;
  let last = 0;

  const tick = (now: number) => {
    const seconds = last ? Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000)) : FIRST_FRAME;
    last = now;
    let resting = true;
    for (const key of keys) {
      const next = stepSpring(
        { value: values[key], velocity: speeds[key] },
        targets[key],
        spring,
        seconds
      );
      if (atRest(next, targets[key], precision)) {
        values[key] = targets[key];
        speeds[key] = 0;
      } else {
        values[key] = next.value;
        speeds[key] = next.velocity;
        resting = false;
      }
    }
    frame = resting ? 0 : requestAnimationFrame(tick);
    paint(values, !resting);
  };

  return {
    values,
    velocities: () => ({ ...speeds }),
    moving: () => frame !== 0,
    to(next, name, distance) {
      Object.assign(targets, next);
      const spec = SPRINGS[name];
      spring = physics({ ...spec, response: spec.response * pace(distance) });
      if (frame) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    },
    jump(next) {
      for (const key of Object.keys(next) as K[]) {
        values[key] = next[key] as number;
        targets[key] = next[key] as number;
        speeds[key] = 0;
      }
      paint(values, frame !== 0);
    },
    kick(next) {
      Object.assign(speeds, next);
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
}
