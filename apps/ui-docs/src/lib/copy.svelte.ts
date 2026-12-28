import { getContext, setContext } from 'svelte';

const KEY = 'ui-docs:copy';

export type CopyStatus = 'idle' | 'copied' | 'failed';

class Copier {
  status = $state<CopyStatus>('idle');
  #timer: ReturnType<typeof setTimeout> | undefined;

  copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      this.status = 'copied';
    } catch {
      this.status = 'failed';
    }
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => (this.status = 'idle'), this.status === 'copied' ? 1500 : 4000);
  };
}

export const createCopier = () => setContext(KEY, new Copier());
export const getCopier = () => getContext<Copier>(KEY);
