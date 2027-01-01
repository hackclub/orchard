export type CurveName =
  | 'snap'
  | 'pop'
  | 'settle'
  | 'glide'
  | 'press'
  | 'track'
  | 'lift'
  | 'sheet'
  | 'bouncy'
  | 'morph'
  | 'bounce'
  | 'cinematic';

export type PhysicalName = 'smooth' | 'snappy' | 'bouncy' | 'expand';

export type SpringName = CurveName | PhysicalName | 'interactive';

export type SpringSpec = { response: number; damping: number };

export const TEMPO = 1;

export const REST = { offset: 0.004, speed: 0.12 } as const;

export const PHYSICAL: Record<PhysicalName, { response: number; bounce: number }> = {
  smooth: { response: 0.24, bounce: 0 },
  snappy: { response: 0.2, bounce: 0.12 },
  bouncy: { response: 0.24, bounce: 0.2 },
  expand: { response: 0.32, bounce: 0.12 }
};

export function fromBounce(response: number, bounce: number): SpringSpec {
  return {
    response,
    damping: Number((bounce >= 0 ? 1 - bounce : 1 / (1 + bounce)).toFixed(4))
  };
}

const physical = (name: PhysicalName) => fromBounce(PHYSICAL[name].response, PHYSICAL[name].bounce);

export const CURVES: Record<CurveName, SpringSpec> = {
  snap: physical('snappy'),
  pop: { response: 0.22, damping: 0.82 },
  settle: { response: 0.18, damping: 1 },
  glide: { response: 0.24, damping: 0.84 },
  press: { response: 0.08, damping: 1 },
  track: { response: 0.16, damping: 1 },
  lift: { response: 0.22, damping: 0.86 },
  sheet: { response: 0.32, damping: 0.92 },
  bouncy: physical('bouncy'),
  morph: physical('smooth'),
  bounce: { response: 0.2, damping: 0.86 },
  cinematic: { response: 0.34, damping: 0.88 }
};

export const SPRINGS: Record<SpringName, SpringSpec> = {
  ...CURVES,
  smooth: physical('smooth'),
  snappy: CURVES.snap,
  expand: physical('expand'),
  interactive: CURVES.press
};

export const EASE = {
  out: 'cubic-bezier(0.22, 1, 0.36, 1)',
  in: 'cubic-bezier(0.4, 0, 1, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)'
} as const;

export const FADE = { in: 100, out: 80, long: 220, color: 100 } as const;

export const MORPH_BLUR = 3;

export const REDUCED = { spring: 120, fade: 80 } as const;

export const EXIT_SCALE = 0.6;

export type LiftKind = 'control' | 'text' | 'row' | 'tile' | 'card';

export type PressKind = LiftKind | 'tint';

export type LiftSpec = { scale: number; shadow: string; wash: number; press: number };

export const LIFT: Record<LiftKind, LiftSpec> = {
  control: { scale: 1, shadow: 'none', wash: 0, press: 0.96 },
  text: { scale: 1, shadow: 'none', wash: 0, press: 0.96 },
  row: { scale: 1, shadow: 'none', wash: 0.07, press: 0.98 },
  tile: { scale: 1.015, shadow: 'var(--shadow-lifted)', wash: 0, press: 0.98 },
  card: { scale: 1.015, shadow: 'var(--shadow-lifted)', wash: 0, press: 0.98 }
};

export const PRESS_DIM = 0.9;

export const LIFT_GROWTH = 4;

export const WASH = { hover: 0.07, press: 0.11 } as const;

export const HOVER = { in: 100, out: 90 } as const;

export const NEIGHBOR = {
  dim: 0.92,
  dimMedia: 0.85,
  scale: 0.99,
  shift: 4,
  grace: 40,
  min: 2,
  max: 12
} as const;

export const STAGGER = { step: 30, cap: 5, rise: 4 } as const;

export const GROW = { start: 0.92, popover: 0.92, dialog: 0.94, drop: 7.5 } as const;

export const ARRIVE = { start: 0.94, from: 12, lag: 50 } as const;

export const LEAVE = {
  scale: 0.86,
  share: 0.5,
  most: 48,
  throw: 320,
  fade: { from: 0.4, to: 0.95 },
  done: 0.985
} as const;

export const RIPPLE = { step: 8, cap: 4 } as const;

export const PACE = { near: 240, far: 720, max: 1.25 } as const;

export const SHARED_MAX = 3;

export const TEMPO_RANGE = { min: 0.05, max: 20 } as const;

let runtimeTempo = TEMPO;

export function tempo() {
  return runtimeTempo;
}

export function setTempo(value: number) {
  runtimeTempo = value > 0 ? Math.min(TEMPO_RANGE.max, Math.max(TEMPO_RANGE.min, value)) : TEMPO;
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--tempo', String(runtimeTempo));
  }
}

export type PhysicalSpring = { mass: number; stiffness: number; damping: number };

export function fromResponse(response: number, dampingRatio: number): PhysicalSpring {
  return {
    mass: 1,
    stiffness: ((2 * Math.PI) / response) ** 2,
    damping: (4 * Math.PI * dampingRatio) / response
  };
}

export function physics(spec: SpringSpec, scale = tempo()): PhysicalSpring {
  return fromResponse(spec.response * scale, spec.damping);
}

export function exitSpec(spec: SpringSpec): SpringSpec {
  return { response: spec.response * EXIT_SCALE, damping: Math.max(1, spec.damping) };
}

export function samplePhysics(
  { mass, stiffness, damping }: PhysicalSpring,
  stepMs = 1000 / 120,
  velocity = 0
) {
  const dt = stepMs / 1000;
  const points: number[] = [];
  let x = 0;
  let v = velocity;
  let t = 0;
  while (t < 3) {
    points.push(x);
    for (let i = 0; i < 8; i++) {
      const a = (-stiffness * (x - 1) - damping * v) / mass;
      v += a * (dt / 8);
      x += v * (dt / 8);
    }
    t += dt;
    if (Math.abs(x - 1) < REST.offset && Math.abs(v) < REST.speed) break;
  }
  points.push(1);
  return { points, durationMs: Math.round((points.length - 1) * stepMs) };
}

export function sampleSpring(spec: SpringSpec, stepMs = 1000 / 120, scale = tempo()) {
  return samplePhysics(physics(spec, scale), stepMs);
}

function toLinear(points: number[], maxPoints: number) {
  const stride = Math.max(1, Math.ceil(points.length / maxPoints));
  const kept: string[] = [];
  for (let i = 0; i < points.length; i += stride) {
    kept.push(`${Number(points[i].toFixed(4))} ${((i / (points.length - 1)) * 100).toFixed(1)}%`);
  }
  kept[0] = '0';
  kept.push('1');
  return `linear(${kept.join(', ')})`;
}

export function physicsCurve(spring: PhysicalSpring, maxPoints = 48) {
  const { points, durationMs } = samplePhysics(spring);
  return { easing: toLinear(points, maxPoints), durationMs };
}

export function springCurve(spec: SpringSpec, maxPoints = 40, scale = tempo()) {
  return physicsCurve(physics(spec, scale), maxPoints);
}

export function springEasing(spec: SpringSpec): {
  easing: (t: number) => number;
  duration: number;
} {
  const { points, durationMs } = sampleSpring(spec);
  const last = points.length - 1;
  return {
    duration: durationMs,
    easing: (t: number) => {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      const x = t * last;
      const i = Math.floor(x);
      return points[i] + (points[i + 1] - points[i]) * (x - i);
    }
  };
}
