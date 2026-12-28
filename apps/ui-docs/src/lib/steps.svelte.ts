import { onDestroy } from 'svelte';

export class Steps {
  at = $state(0);
  #order: number[];
  #hold: number;
  #timers: ReturnType<typeof setTimeout>[] = [];

  constructor(order: number[], hold = 1100) {
    this.at = order.at(-1) ?? 0;
    this.#order = order;
    this.#hold = hold;
    onDestroy(this.stop);
  }

  replay = () => {
    this.stop();
    this.#timers = this.#order.map((step, i) => setTimeout(() => (this.at = step), i * this.#hold));
  };

  stop = () => this.#timers.forEach(clearTimeout);
}
