import { untrack } from 'svelte';
import { motionLevel, springProgress } from '../../motion/index';
import { tempo } from '../../tokens/springs';
import { stripAnsi } from './log';
import type { LogLine } from './types';

const OVERSCAN = 12;
const NEAR_END = 24;
const FOOT = 8;

export class LogWindow {
  scroller = $state<HTMLElement>();
  body = $state<HTMLElement>();
  viewport = $state(0);
  top = $state(0);
  head = $state(0);
  inset = $state(0);
  rowHeight = $state(18);
  charWidth = $state(7.2);
  textLeft = $state(0);

  #lines: () => readonly LogLine[];
  #wrap: () => boolean;
  #covered: () => number;
  #following: { get: () => boolean; set: (on: boolean) => void };
  #columns = $state(0);
  #version = $state(0);
  #measured = new Map<LogLine['id'], number>();
  #anchor: { id: LogLine['id']; delta: number } | null = null;
  #last = 0;
  #height = 0;
  #glide = 0;

  constructor(options: {
    lines: () => readonly LogLine[];
    wrap: () => boolean;
    covered: () => number;
    following: { get: () => boolean; set: (on: boolean) => void };
  }) {
    this.#lines = options.lines;
    this.#wrap = options.wrap;
    this.#covered = options.covered;
    this.#following = options.following;

    $effect(() => {
      void this.#wrap();
      this.#measured.clear();
      untrack(() => this.#version++);
    });

    $effect(() => {
      if (this.body) this.body.style.height = `${this.total}px`;
      void this.offsets;
      void this.head;
      void this.viewport;
      void this.foot;
      void this.#following.get();
      untrack(() => {
        if (this.scroller) this.viewport = this.scroller.clientHeight;
        this.#restore();
      });
    });

    $effect(() => () => cancelAnimationFrame(this.#glide));
  }

  offsets = $derived.by(() => {
    void this.#version;
    const lines = this.#lines();
    const out = new Float64Array(lines.length + 1);
    for (let i = 0; i < lines.length; i++)
      out[i + 1] = out[i] + (this.#measured.get(lines[i].id) ?? this.#estimate(lines[i].text));
    return out;
  });

  positions = $derived.by(() => new Map(this.#lines().map((line, i) => [line.id, i])));
  total = $derived(this.offsets[this.offsets.length - 1]);
  start = $derived(Math.max(0, this.indexAt(this.top - this.head) - OVERSCAN));
  end = $derived(
    Math.min(
      this.offsets.length - 1,
      this.indexAt(this.top - this.head + this.viewport) + OVERSCAN + 1
    )
  );
  foot = $derived.by(() => {
    const foot = FOOT + this.#covered();
    const seen = this.viewport - this.inset - foot;
    if (seen <= 0 || this.head + this.total + foot <= this.viewport + 1) return foot;
    return foot + (seen % this.rowHeight);
  });
  before = $derived(this.offsets[this.start]);

  #estimate(text: string) {
    let rows = 0;
    for (const part of stripAnsi(text).split('\n'))
      rows += this.#wrap() && this.#columns ? Math.ceil(part.length / this.#columns) || 1 : 1;
    return rows * this.rowHeight;
  }

  indexAt(y: number) {
    let low = 0;
    let high = Math.max(0, this.offsets.length - 2);
    while (low < high) {
      const middle = (low + high + 1) >>> 1;
      if (this.offsets[middle] <= y) low = middle;
      else high = middle - 1;
    }
    return low;
  }

  lineAt(clientY: number) {
    if (!this.scroller) return 0;
    return this.indexAt(clientY - this.scroller.getBoundingClientRect().top + this.top - this.head);
  }

  onscroll = () => {
    const el = this.scroller;
    if (!el) return;
    const top = el.scrollTop;
    if (this.#glide) {
      this.#last = this.top = top;
      return;
    }
    const left = el.scrollHeight - top - el.clientHeight;
    if (left <= 1 || (left <= NEAR_END && top >= this.#last)) this.#following.set(true);
    else if (top < this.#last - 1 && el.scrollHeight === this.#height) this.#following.set(false);
    this.#last = top;
    this.#height = el.scrollHeight;
    this.top = top;
    this.#remember();
  };

  onwheel = (event: WheelEvent) => {
    this.halt();
    if (event.deltaY < 0 && this.top > 0) this.#following.set(false);
  };

  #remember() {
    const index = this.indexAt(this.top - this.head);
    const line = this.#lines()[index];
    this.#anchor = line ? { id: line.id, delta: this.top - this.head - this.offsets[index] } : null;
  }

  #move(top: number) {
    const el = this.scroller;
    if (!el) return;
    if (Math.abs(el.scrollTop - top) >= 0.5) el.scrollTop = top;
    this.#last = el.scrollTop;
    this.#height = el.scrollHeight;
    this.top = el.scrollTop;
  }

  halt = () => {
    if (!this.#glide) return;
    cancelAnimationFrame(this.#glide);
    this.#glide = 0;
    this.#height = this.scroller?.scrollHeight ?? 0;
    this.#remember();
  };

  #glideTo(target: () => number, done: () => void) {
    const el = this.scroller;
    if (!el) return;
    cancelAnimationFrame(this.#glide);
    this.#glide = 0;
    if (motionLevel() !== 'full') return done();
    const far = el.clientHeight;
    const end = target();
    const from = Math.min(Math.max(el.scrollTop, end - far), end + far);
    if (Math.abs(end - from) < 1) return done();
    const { duration, at } = springProgress('glide', { distance: Math.abs(end - from) });
    const total = duration * tempo();
    this.#move(from);
    let began = 0;
    const step = (now: number) => {
      began ||= now - 1000 / 60;
      const spent = now - began;
      if (spent >= total) {
        this.#glide = 0;
        return done();
      }
      this.#move(from + (target() - from) * at((spent / total) * duration));
      this.#glide = requestAnimationFrame(step);
    };
    this.#glide = requestAnimationFrame(step);
  }

  latest() {
    const el = this.scroller;
    if (!el) return this.#following.set(true);
    this.#glideTo(
      () => el.scrollHeight - el.clientHeight,
      () => this.#following.set(true)
    );
  }

  #restore() {
    const el = this.scroller;
    if (!el || this.#glide) return;
    if (this.#following.get()) return this.#move(el.scrollHeight - el.clientHeight);
    const index = this.#anchor && this.positions.get(this.#anchor.id);
    if (index == null) return;
    this.#move(this.head + this.offsets[index] + this.#anchor!.delta);
  }

  reveal(index: number, block: 'center' | 'nearest' = 'center') {
    const el = this.scroller;
    if (!el) return;
    const from = this.head + this.offsets[index];
    const height = this.offsets[index + 1] - this.offsets[index];
    const seen = el.clientHeight - this.inset;
    let top = from - this.inset - (seen - height) / 2;
    if (block === 'nearest') {
      if (from < this.top + this.inset) top = from - this.inset;
      else if (from + height > this.top + el.clientHeight) top = from + height - el.clientHeight;
      else return;
    }
    this.#following.set(false);
    if (block === 'nearest') {
      this.#move(top);
      this.#remember();
      return;
    }
    const end = Math.min(Math.max(0, top), el.scrollHeight - el.clientHeight);
    this.#glideTo(
      () => end,
      () => {
        this.#move(end);
        this.#remember();
      }
    );
  }

  measure(rows: HTMLElement) {
    const text = rows.querySelector<HTMLElement>('[data-text]');
    if (text) {
      this.textLeft = text.offsetLeft;
      const columns = Math.floor(text.clientWidth / this.charWidth);
      if (this.#wrap() && columns !== this.#columns) {
        this.#columns = columns;
        this.#measured.clear();
      }
    }
    const lines = this.#lines();
    let changed = false;
    for (const row of rows.children) {
      const index = Number((row as HTMLElement).dataset.index);
      const line = lines[index];
      if (!line) continue;
      const height = row.getBoundingClientRect().height;
      if (!height || Math.abs(height - (this.offsets[index + 1] - this.offsets[index])) < 0.1)
        continue;
      this.#measured.set(line.id, height);
      changed = true;
    }
    if (changed) this.#version++;
  }

  watch = (rows: HTMLElement) => {
    const observer = new ResizeObserver(() => {
      this.measure(rows);
      this.#restore();
    });
    observer.observe(rows);
    observer.observe(rows.parentElement!);
    $effect(() => {
      void this.start;
      void this.end;
      void this.#lines();
      untrack(() => this.measure(rows));
    });
    return () => observer.disconnect();
  };

  probe = (el: HTMLElement) => {
    const read = () => {
      const box = el.getBoundingClientRect();
      if (!box.width) return;
      this.charWidth = box.width / 10;
      this.rowHeight = box.height;
    };
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  };
}
