import type { LogWindow } from './log-window.svelte';
import type { LogLine } from './types';

const EDGE = 24;

export class LogSelection {
  #lines: () => readonly LogLine[];
  #view: LogWindow;
  #anchor = $state<LogLine['id'] | null>(null);
  #focus = $state<LogLine['id'] | null>(null);
  #native = false;
  #stop: (() => void) | null = null;
  dragging = $state(false);

  constructor(lines: () => readonly LogLine[], view: LogWindow) {
    this.#lines = lines;
    this.#view = view;
  }

  #ends = $derived.by((): [number, number] | null => {
    if (this.#anchor === null || this.#focus === null) return null;
    const a = this.#view.positions.get(this.#anchor);
    const b = this.#view.positions.get(this.#focus);
    return a === undefined || b === undefined ? null : [Math.min(a, b), Math.max(a, b)];
  });
  from = $derived(this.#ends?.[0] ?? -1);
  to = $derived(this.#ends?.[1] ?? -1);
  count = $derived(this.#ends ? this.to - this.from + 1 : 0);

  get native() {
    void this.#ends;
    return this.#native;
  }

  get lines() {
    return this.count ? this.#lines().slice(this.from, this.to + 1) : [];
  }

  set(anchor: number, focus = anchor, native = false) {
    const lines = this.#lines();
    if (!lines[anchor] || !lines[focus]) return;
    this.#anchor = lines[anchor].id;
    this.#focus = lines[focus].id;
    this.#native = native;
    if (!native) window.getSelection()?.removeAllRanges();
  }

  all() {
    this.set(0, this.#lines().length - 1);
  }

  clear() {
    this.#anchor = null;
    this.#focus = null;
    this.#native = false;
  }

  extend(index: number) {
    const anchor = this.#anchor === null ? undefined : this.#view.positions.get(this.#anchor);
    this.set(anchor ?? index, index);
  }

  step(by: 1 | -1) {
    const focus = this.#focus === null ? undefined : this.#view.positions.get(this.#focus);
    const next =
      focus === undefined
        ? this.#view.indexAt(this.#view.top - this.#view.head + 1)
        : Math.min(this.#lines().length - 1, Math.max(0, focus + by));
    this.extend(next);
    this.#view.reveal(next, 'nearest');
  }

  press = (el: HTMLElement) => {
    el.addEventListener('mousedown', this.#down);
    return () => el.removeEventListener('mousedown', this.#down);
  };

  #down = (event: MouseEvent) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    const row = target.closest<HTMLElement>('[data-index]');
    if (!row) return;
    const start = Number(row.dataset.index);
    const scroller = this.#view.scroller!;
    if (event.shiftKey && this.count) {
      event.preventDefault();
      scroller.focus({ preventScroll: true });
      this.extend(start);
      return;
    }
    const gutter = !!target.closest('[data-gutter]');
    const id = this.#lines()[start]?.id;
    this.clear();
    if (gutter) {
      event.preventDefault();
      scroller.focus({ preventScroll: true });
      this.set(start);
    }

    let y = event.clientY;
    let frame = 0;
    const update = () => {
      const anchor = this.#view.positions.get(id);
      if (anchor === undefined) return;
      const box = scroller.getBoundingClientRect();
      const index = this.#view.lineAt(Math.min(box.bottom - 1, Math.max(box.top, y)));
      if (!this.dragging && index === anchor) return;
      this.dragging = true;
      this.set(anchor, index);
    };
    const scroll = () => {
      frame = 0;
      const box = scroller.getBoundingClientRect();
      const past =
        y < box.top + EDGE ? y - box.top - EDGE : y > box.bottom - EDGE ? y - box.bottom + EDGE : 0;
      if (!past || !this.dragging) return;
      scroller.scrollTop += Math.max(-60, Math.min(60, past / 2));
      this.#view.onscroll();
      update();
      frame = requestAnimationFrame(scroll);
    };
    const move = (next: MouseEvent) => {
      if (!next.buttons) return this.#stop?.();
      y = next.clientY;
      update();
      if (!frame) frame = requestAnimationFrame(scroll);
    };
    const up = () => this.#stop?.();
    this.#stop?.();
    this.#stop = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      cancelAnimationFrame(frame);
      this.dragging = false;
      this.#stop = null;
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  watch = (rows: HTMLElement) => {
    const indexOf = (node: Node | null) => {
      const el = node instanceof Element ? node : node?.parentElement;
      const row = el?.closest<HTMLElement>('[data-index]');
      return row && rows.contains(row) ? Number(row.dataset.index) : -1;
    };
    const changed = () => {
      if (this.dragging) return;
      const selection = document.getSelection();
      if (!selection || selection.isCollapsed) {
        if (this.#native) this.clear();
        return;
      }
      const a = indexOf(selection.anchorNode);
      const b = indexOf(selection.focusNode);
      if (a >= 0 && b >= 0) this.set(a, b, true);
      else if (this.#native) this.clear();
    };
    document.addEventListener('selectionchange', changed);
    return () => {
      document.removeEventListener('selectionchange', changed);
      this.#stop?.();
    };
  };
}
