import { get, writable } from 'svelte/store';
import { tempo } from '../../tokens/springs';
import type { ToastColor, ToastPosition } from '../../contracts';
import type { Toast } from './types';

export type ToastInput = Omit<Toast, 'id' | 'exiting' | 'version'>;

export const TOAST_DURATION = 6000;
export const TOAST_EXIT_MS = 420;
export const TOAST_RESUME_MS = 1500;
export const DEFAULT_POSITION: ToastPosition = 'bottom-right';

export interface ToastStoreOptions {
  duration?: number;
  durations?: Partial<Record<ToastColor, number>>;
}

type Timer = { remaining: number; started: number; handle?: ReturnType<typeof setTimeout> };

export function createToastStore(options: ToastStoreOptions = {}) {
  const durations = { error: 0, loading: 0, ...options.durations } as Partial<
    Record<ToastColor, number>
  >;
  const store = writable<Toast[]>([]);
  const timers = new Map<string, Timer>();
  let held = new Set<string>();
  let paused = false;
  let seq = 0;

  function disarm(id: string) {
    const timer = timers.get(id);
    if (timer?.handle) clearTimeout(timer.handle);
    timers.delete(id);
  }

  function run(id: string, timer: Timer, ms: number) {
    if (paused || held.has(id) || timer.handle) return;
    timer.started = Date.now();
    timer.handle = setTimeout(() => remove(id), ms);
  }

  function halt(timer: Timer) {
    if (!timer.handle) return;
    clearTimeout(timer.handle);
    timer.handle = undefined;
    timer.remaining = Math.max(0, timer.remaining - (Date.now() - timer.started));
  }

  function carryOn() {
    for (const [id, timer] of timers) run(id, timer, Math.max(timer.remaining, TOAST_RESUME_MS));
  }

  function arm(id: string, ms: number) {
    disarm(id);
    const timer: Timer = { remaining: ms, started: Date.now() };
    timers.set(id, timer);
    run(id, timer, ms);
  }

  function lifetime(toast: Pick<Toast, 'color' | 'duration'>) {
    return toast.duration ?? durations[toast.color] ?? options.duration ?? TOAST_DURATION;
  }

  function add(toast: ToastInput) {
    const id = `t${++seq}`;
    const description = toast.description === toast.title ? undefined : toast.description;
    store.update((list) => [...list, { ...toast, description, id, version: 0 }]);
    const ms = lifetime(toast);
    if (ms > 0) arm(id, ms);
    return id;
  }

  function update(id: string, patch: Partial<ToastInput>) {
    let next: Toast | undefined;
    store.update((list) =>
      list.map((t) => {
        if (t.id !== id) return t;
        next = { ...t, ...patch, version: (t.version ?? 0) + 1 };
        return next;
      })
    );
    if (!next) return;
    const ms = lifetime(next);
    if (ms > 0) arm(id, ms);
    else disarm(id);
  }

  function remove(id: string) {
    disarm(id);
    const target = get(store).find((t) => t.id === id);
    if (!target || target.exiting) return;
    store.update((list) => list.map((t) => (t.id === id ? { ...t, exiting: true } : t)));
    setTimeout(
      () => store.update((list) => list.filter((t) => t.id !== id)),
      TOAST_EXIT_MS * tempo()
    );
  }

  function clear() {
    for (const id of [...timers.keys()]) disarm(id);
    for (const t of get(store)) remove(t.id);
  }

  function pause() {
    if (paused) return;
    paused = true;
    for (const timer of timers.values()) halt(timer);
  }

  function resume() {
    if (!paused) return;
    paused = false;
    carryOn();
  }

  function hold(ids: Iterable<string>) {
    held = new Set(ids);
    for (const [id, timer] of timers) if (held.has(id)) halt(timer);
    carryOn();
  }

  async function promise<T>(
    work: Promise<T>,
    copy: {
      loading: string;
      success: string | ((value: T) => string);
      error: string | ((error: unknown) => string);
      description?: string;
      position?: ToastPosition;
    }
  ): Promise<T> {
    const { description, position } = copy;
    const id = add({ title: copy.loading, color: 'loading', position });
    const settle = (patch: Pick<ToastInput, 'color' | 'title' | 'description'>) => {
      if (get(store).some((t) => t.id === id && !t.exiting)) update(id, patch);
      else add({ ...patch, position });
    };
    try {
      const value = await work;
      const title = typeof copy.success === 'function' ? copy.success(value) : copy.success;
      settle({ color: 'success', title, description });
      return value;
    } catch (error) {
      const title = typeof copy.error === 'function' ? copy.error(error) : copy.error;
      settle({ color: 'error', title });
      throw error;
    }
  }

  return {
    subscribe: store.subscribe,
    add,
    update,
    remove,
    clear,
    pause,
    resume,
    hold,
    promise,
    lifetime
  };
}

export const toasts = createToastStore();
