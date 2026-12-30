import { motionLevel, type MotionLevel } from '../motion';
import { EASE, FADE, SHARED_MAX, tempo } from '../tokens/springs';
import { inset, onScreen, viewport, type Box, type Point, type Viewport } from './geometry';
import { drive, type Drive } from './spring';

type Travel = Drive<'x' | 'y' | 'sx' | 'sy'>;

type Entry = { key: string; el: HTMLElement; travel?: Travel; rest?: () => void };

type Snapshot = { box: Box; velocity: Point & { sx: number; sy: number } };

export type SharedStart = { x: number; y: number; sx: number; sy: number };

export type Navigation = { complete: Promise<unknown> };

export type CarryOptions = { page?: () => Element | null };

const mounted = new Set<Entry>();
let snapshots = new Map<string, Snapshot>();
let arrivals: Entry[] | null = null;
let latest = 0;
let names = new Map<string, string>();
const named = new Map<HTMLElement, number>();

const PART = 'shared-part';

function nameOf(key: string) {
  const known = names.get(key);
  if (known) return known;
  const name = `${PART}-${names.size + 1}`;
  names.set(key, name);
  return name;
}

function mark(el: HTMLElement, key: string, run: number) {
  el.style.setProperty('view-transition-name', nameOf(key));
  el.style.setProperty('view-transition-class', PART);
  named.set(el, run);
}

function unmark(run: number) {
  for (const [el, owner] of named) {
    if (owner !== run) continue;
    named.delete(el);
    el.style.removeProperty('view-transition-name');
    el.style.removeProperty('view-transition-class');
  }
}

export function uncovered(page: Element): string | null {
  const rect = page.getBoundingClientRect();
  const screen = viewport();
  const left = Math.max(0, rect.left);
  const top = Math.max(0, rect.top);
  const right = Math.min(screen.width, rect.right);
  const bottom = Math.min(screen.height, rect.bottom);
  if (right - left < 2 || bottom - top < 2) return null;
  const shows = (x: number, y: number) => {
    const hit = document.elementFromPoint(x, y);
    return !!hit && (page.contains(hit) || hit.contains(page));
  };
  const across = [0.25, 0.5, 0.75].map((part) => left + (right - left) * part);
  const down = [0.25, 0.5, 0.75].map((part) => top + (bottom - top) * part);
  const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const t = Math.min(...across.map((x) => inset(top + 1, middle.y, (y) => shows(x, y)))) - 1;
  const b = Math.max(...across.map((x) => inset(bottom - 1, middle.y, (y) => shows(x, y)))) + 1;
  const l = Math.min(...down.map((y) => inset(left + 1, middle.x, (x) => shows(x, y)))) - 1;
  const r = Math.max(...down.map((y) => inset(right - 1, middle.x, (x) => shows(x, y)))) + 1;
  if (r - l < 8 || b - t < 8) return null;
  const at = (x: number, y: number) =>
    `${(x - rect.left).toFixed(1)}px ${(y - rect.top).toFixed(1)}px`;
  return `polygon(${at(l, t)}, ${at(r, t)}, ${at(r, b)}, ${at(l, b)})`;
}

function layered() {
  return (
    typeof (document as Transitions).startViewTransition === 'function' &&
    typeof CSS !== 'undefined' &&
    CSS.supports('view-transition-class', PART)
  );
}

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
  entry.travel?.stop();
  entry.rest?.();
  const to = el.getBoundingClientRect();
  const start = sharedStart(from.box, to, viewport(), level);
  if (!start) return false;
  const inline = getComputedStyle(el).display === 'inline';
  const paint = (v: SharedStart, moving: boolean) => {
    if (!moving) {
      el.style.translate = '';
      el.style.scale = '';
      el.style.transformOrigin = '';
      if (inline) el.style.display = '';
      delete el.dataset.sharedMoving;
      entry.rest = undefined;
      return;
    }
    el.style.translate = `${v.x.toFixed(2)}px ${v.y.toFixed(2)}px`;
    el.style.scale = `${v.sx.toFixed(4)} ${v.sy.toFixed(4)}`;
  };
  if (inline) el.style.display = 'inline-block';
  el.style.transformOrigin = '0 0';
  el.dataset.sharedMoving = '';
  const motion = drive(start, paint, 0.002);
  entry.travel = motion;
  entry.rest = () => paint(start, false);
  paint(start, true);
  const { offsetWidth = to.width, offsetHeight = to.height } = el;
  motion.kick({
    x: from.velocity.x,
    y: from.velocity.y,
    sx: from.velocity.sx / Math.max(1, offsetWidth),
    sy: from.velocity.sy / Math.max(1, offsetHeight)
  });
  motion.to({ x: 0, y: 0, sx: 1, sy: 1 }, 'expand', Math.hypot(start.x, start.y));
  return true;
}

const LAYERS = 24;

function capture(run: number, layer: boolean) {
  const taken = new Map<string, Snapshot>();
  const screen = viewport();
  let layers = 0;
  for (const entry of mounted) {
    if (taken.has(entry.key) || !entry.el.isConnected) continue;
    const rect = entry.el.getBoundingClientRect();
    if (layer && layers < LAYERS && onScreen(rect, screen)) {
      mark(entry.el, entry.key, run);
      layers += 1;
    }
    const speed = entry.travel?.moving() ? entry.travel.velocities() : { x: 0, y: 0, sx: 0, sy: 0 };
    const { offsetWidth = 0, offsetHeight = 0 } = entry.el;
    taken.set(entry.key, {
      box: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      velocity: {
        x: speed.x,
        y: speed.y,
        sx: speed.sx * offsetWidth,
        sy: speed.sy * offsetHeight
      }
    });
  }
  return taken;
}

function land(level: MotionLevel, run: number, layer: boolean) {
  const waiting = arrivals ?? [];
  arrivals = null;
  const fresh = new Set(waiting);
  const landed = new Set<string>();
  let moving = 0;
  for (const entry of [...waiting, ...mounted]) {
    if (moving >= SHARED_MAX) break;
    if (landed.has(entry.key) || !entry.el.isConnected) continue;
    const from = snapshots.get(entry.key);
    if (!from) continue;
    const paired = layer && names.has(entry.key);
    if (!travel(entry, from, level)) {
      if (fresh.has(entry)) continue;
      landed.add(entry.key);
      if (paired) mark(entry.el, entry.key, run);
      continue;
    }
    landed.add(entry.key);
    moving += 1;
    if (paired) mark(entry.el, entry.key, run);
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
  const mine = (latest += 1);
  const layer = level === 'full' && layered();
  const pageOf = () =>
    options.page ? options.page() : (document.querySelector('main') ?? document.body);
  names = new Map();
  snapshots = capture(mine, layer);
  arrivals = [];
  const arrive = (at: MotionLevel) => {
    if (mine === latest) land(at, mine, layer);
  };
  const doc = document as Transitions;
  const root = document.documentElement;
  if (layered()) {
    return new Promise<void>((resolve) => {
      const before = pageOf();
      root.dataset.sharedNav = '';
      before?.setAttribute('data-shared-page', '');
      const clip = before ? uncovered(before) : null;
      if (clip) root.style.setProperty('--shared-page-clip', clip);
      else root.style.removeProperty('--shared-page-clip');
      const transition = doc.startViewTransition!(async () => {
        resolve();
        try {
          await navigation.complete;
        } finally {
          unmark(mine);
          arrive(level);
          const after = pageOf();
          if (after !== before) before?.removeAttribute('data-shared-page');
          if (mine === latest) after?.setAttribute('data-shared-page', '');
        }
      });
      transition.finished
        .catch(() => {})
        .finally(() => {
          unmark(mine);
          if (mine !== latest) return;
          delete root.dataset.sharedNav;
          root.style.removeProperty('--shared-page-clip');
          for (const page of document.querySelectorAll('[data-shared-page]'))
            page.removeAttribute('data-shared-page');
        });
    });
  }
  const arrived = () => {
    if (mine !== latest) return;
    land(level, mine, false);
    pageOf()?.animate({ opacity: [0, 1] }, { duration: FADE.in * tempo(), easing: EASE.out });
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
