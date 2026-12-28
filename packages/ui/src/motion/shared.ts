import { motionLevel, type MotionLevel } from '../motion';
import { EASE, FADE, SHARED_MAX, tempo } from '../tokens/springs';
import { onScreen, viewport, type Box, type Point, type Viewport } from './geometry';
import { drive, type Drive } from './spring';

type Travel = Drive<'x' | 'y' | 'sx' | 'sy'>;

type Entry = { key: string; el: HTMLElement; travel?: Travel };

type Snapshot = { box: Box; velocity: Point };

export type SharedStart = { x: number; y: number; sx: number; sy: number };

export type Navigation = { complete: Promise<unknown> };

export type CarryOptions = { page?: () => Element | null };

const mounted = new Set<Entry>();
let snapshots = new Map<string, Snapshot>();
let arrivals: Entry[] | null = null;
let latest = 0;

export function sharedStart(
  from: Box | null | undefined,
  to: Box,
  screen: Viewport,
  level: MotionLevel
): SharedStart | null {
  if (level !== 'full' || !from) return null;
  if (!onScreen(from, screen) || !onScreen(to, screen)) return null;
  const start = {
    x: from.left - to.left,
    y: from.top - to.top,
    sx: from.width / to.width,
    sy: from.height / to.height
  };
  const still =
    Math.abs(start.x) < 0.5 &&
    Math.abs(start.y) < 0.5 &&
    Math.abs(start.sx - 1) < 0.005 &&
    Math.abs(start.sy - 1) < 0.005;
  return still ? null : start;
}

function travel(entry: Entry, from: Snapshot, level: MotionLevel) {
  const { el } = entry;
  const start = sharedStart(from.box, el.getBoundingClientRect(), viewport(), level);
  if (!start) return false;
  const inline = getComputedStyle(el).display === 'inline';
  const paint = (v: SharedStart, moving: boolean) => {
    if (!moving) {
      el.style.translate = '';
      el.style.scale = '';
      el.style.transformOrigin = '';
      if (inline) el.style.display = '';
      delete el.dataset.sharedMoving;
      return;
    }
    el.style.translate = `${v.x.toFixed(2)}px ${v.y.toFixed(2)}px`;
    el.style.scale = `${v.sx.toFixed(4)} ${v.sy.toFixed(4)}`;
  };
  if (inline) el.style.display = 'inline-block';
  el.style.transformOrigin = '0 0';
  el.dataset.sharedMoving = '';
  entry.travel?.stop();
  const motion = drive(start, paint, 0.002);
  entry.travel = motion;
  paint(start, true);
  motion.kick({ x: from.velocity.x, y: from.velocity.y });
  motion.to({ x: 0, y: 0, sx: 1, sy: 1 }, 'glide', Math.hypot(start.x, start.y));
  return true;
}

function capture() {
  const taken = new Map<string, Snapshot>();
  for (const entry of mounted) {
    if (taken.has(entry.key) || !entry.el.isConnected) continue;
    const rect = entry.el.getBoundingClientRect();
    const speed = entry.travel?.moving() ? entry.travel.velocities() : { x: 0, y: 0 };
    taken.set(entry.key, {
      box: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      velocity: { x: speed.x, y: speed.y }
    });
  }
  return taken;
}

function land(level: MotionLevel) {
  const waiting = arrivals ?? [];
  arrivals = null;
  let moving = 0;
  for (const entry of waiting) {
    if (moving >= SHARED_MAX) break;
    const from = snapshots.get(entry.key);
    if (from && entry.el.isConnected && travel(entry, from, level)) moving += 1;
  }
  snapshots = new Map();
}

type Transitions = Document & {
  startViewTransition?: (update: () => Promise<void>) => { finished: Promise<void> };
};

export function carryShared(
  navigation: Navigation,
  options: CarryOptions = {}
): void | Promise<void> {
  const level = motionLevel();
  if (level === 'off') return;
  snapshots = capture();
  arrivals = [];
  const mine = (latest += 1);
  const arrive = (at: MotionLevel) => {
    if (mine === latest) land(at);
  };
  const doc = document as Transitions;
  const root = document.documentElement;
  if (typeof doc.startViewTransition === 'function') {
    return new Promise<void>((resolve) => {
      root.dataset.sharedNav = '';
      const transition = doc.startViewTransition!(async () => {
        resolve();
        try {
          await navigation.complete;
        } finally {
          arrive(level);
        }
      });
      transition.finished
        .catch(() => {})
        .finally(() => {
          if (mine === latest) delete root.dataset.sharedNav;
        });
    });
  }
  const arrived = () => {
    if (mine !== latest) return;
    land(level);
    const page = options.page ? options.page() : (document.querySelector('main') ?? document.body);
    page?.animate({ opacity: [0, 1] }, { duration: FADE.in * tempo(), easing: EASE.out });
  };
  navigation.complete.then(arrived, () => arrive('off'));
}

export function shared(key: string) {
  return (el: HTMLElement) => {
    const entry: Entry = { key, el };
    el.dataset.shared = key;
    mounted.add(entry);
    arrivals?.push(entry);
    return () => {
      mounted.delete(entry);
      entry.travel?.stop();
      delete el.dataset.shared;
    };
  };
}
