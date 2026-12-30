import { SPRINGS, exitSpec, physics, tempo, type SpringName } from '../tokens/springs';
import { pace } from '../motion';
import { stepSpring, type SpringState } from './spring';

export type Leg = {
  from: number;
  to: number;
  velocity?: number;
  grain?: number;
};

export type Flight<K extends string> = {
  duration: number;
  step: number;
  frames: Record<K, number[]>;
  at(ms: number): Record<K, SpringState>;
};

export type Lead<K extends string> = {
  ms: number;
  at(ms: number): Record<K, SpringState>;
};

export type FlightOptions<K extends string = string> = {
  exit?: boolean;
  distance?: number;
  step?: number;
  lead?: Lead<K>;
};

const LONGEST = 3000;
const FRAME = 1000 / 60;

export function flight<K extends string>(
  legs: Record<K, Leg>,
  name: SpringName,
  { exit = false, distance, step: longest = FRAME, lead }: FlightOptions<K> = {}
): Flight<K> {
  const base = exit ? exitSpec(SPRINGS[name]) : SPRINGS[name];
  const spring = physics({ ...base, response: base.response * pace(distance) });
  const keys = Object.keys(legs) as K[];
  const wait = lead ? Math.ceil(lead.ms / longest) : 0;
  const step = lead && wait ? lead.ms / wait : longest;
  const before = lead ? Array.from({ length: wait + 1 }, (_, i) => lead.at(i * step)) : [];
  const states = Object.fromEntries(
    keys.map((key) => [
      key,
      lead
        ? before.map((state) => state[key])
        : [{ value: legs[key].from, velocity: legs[key].velocity ?? 0 }]
    ])
  ) as Record<K, SpringState[]>;
  const settled = (key: K) => {
    const { to, grain = 0.1 } = legs[key];
    const { value, velocity } = states[key].at(-1)!;
    return Math.abs(value - to) < grain && Math.abs(velocity) < grain * 20;
  };
  let duration = wait * step;
  const longestTrip = LONGEST * Math.max(1, tempo());
  while (duration < longestTrip && !keys.every(settled)) {
    for (const key of keys)
      states[key].push(stepSpring(states[key].at(-1)!, legs[key].to, spring, step / 1000));
    duration += step;
  }
  for (const key of keys) states[key].push({ value: legs[key].to, velocity: 0 });
  duration += step;
  return {
    duration,
    step,
    frames: Object.fromEntries(
      keys.map((key) => [key, states[key].map(({ value }) => value)])
    ) as Record<K, number[]>,
    at(ms) {
      const spot = Math.min(duration, Math.max(0, ms)) / step;
      const i = Math.min(Math.floor(spot), Math.round(duration / step) - 1);
      const part = spot - i;
      return Object.fromEntries(
        keys.map((key) => {
          const [a, b] = [states[key][i], states[key][i + 1]];
          return [
            key,
            {
              value: a.value + (b.value - a.value) * part,
              velocity: a.velocity + (b.velocity - a.velocity) * part
            }
          ];
        })
      ) as Record<K, SpringState>;
    }
  };
}
