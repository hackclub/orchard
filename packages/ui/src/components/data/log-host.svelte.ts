import { getContext, setContext } from 'svelte';
import type { Snippet } from 'svelte';
import type { LogAction, LogFilters } from './types';

const KEY = Symbol('log-host');

export const BAR_HEIGHT = 44;

export interface LogPanel {
  readonly toolbar: boolean;
  readonly filters: LogFilters;
  readonly shown: number;
  readonly total: number;
  readonly scrolled: boolean;
  readonly sources: string[];
  readonly sourceLabel: string;
  readonly timed: boolean;
  readonly caption: string | undefined;
  readonly actions: LogAction[];
  field: HTMLInputElement | undefined;
  change: (next: Partial<LogFilters>) => void;
}

export class LogHost {
  element = $state<HTMLElement | null>(null);
  bar = $state(BAR_HEIGHT);
  notice = $state.raw<Snippet>();
  covers: () => boolean;
  #open: LogPanel[] = [];
  #views = $state.raw<readonly LogPanel[]>([]);

  constructor(covers: () => boolean) {
    this.covers = covers;
  }

  get panel() {
    return this.#views.findLast(({ toolbar }) => toolbar) ?? null;
  }

  get viewed() {
    return this.#views.length > 0;
  }

  get scrolled() {
    return !!this.#views.at(-1)?.scrolled;
  }

  view(panel: LogPanel) {
    this.#show([...this.#open, panel]);
    return () => this.#show(this.#open.filter((each) => each !== panel));
  }

  #show(views: LogPanel[]) {
    this.#open = views;
    this.#views = views;
  }

  get inset() {
    return this.covers() ? this.bar : 0;
  }
}

export const hostLogs = (covers: () => boolean) => setContext(KEY, new LogHost(covers));
export const logHost = () => getContext<LogHost | undefined>(KEY);
