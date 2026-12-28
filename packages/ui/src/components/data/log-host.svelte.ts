import { getContext, setContext } from 'svelte';
import type { Snippet } from 'svelte';
import type { LogAction, LogFilters } from './types';

const KEY = Symbol('log-host');

export const BAR_HEIGHT = 44;

export interface LogPanel {
  readonly filters: LogFilters;
  readonly shown: number;
  readonly total: number;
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
  panel = $state.raw<LogPanel | null>(null);
  bar = $state(BAR_HEIGHT);
  scrolled = $state(false);
  viewed = $state(false);
  notice = $state.raw<Snippet>();
  covers: () => boolean;

  constructor(covers: () => boolean) {
    this.covers = covers;
  }

  get inset() {
    return this.covers() ? this.bar : 0;
  }
}

export const hostLogs = (covers: () => boolean) => setContext(KEY, new LogHost(covers));
export const logHost = () => getContext<LogHost | undefined>(KEY);
