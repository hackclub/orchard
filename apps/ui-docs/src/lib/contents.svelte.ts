import { getContext, setContext } from 'svelte';

const KEY = 'ui-docs:toc';

export type TocEntry = { id: string; title: string };

export const slug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

class Toc {
  entries = $state<TocEntry[]>([]);

  add(entry: TocEntry) {
    this.entries.push(entry);
    return () => {
      this.entries = this.entries.filter(({ id }) => id !== entry.id);
    };
  }

  sort() {
    const at = (id: string) => document.getElementById(id);
    const sorted = [...this.entries].sort((a, b) => {
      const [first, second] = [at(a.id), at(b.id)];
      if (!first || !second || first === second) return 0;
      return first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
    if (sorted.some(({ id }, i) => id !== this.entries[i].id)) this.entries = sorted;
  }
}

export const createToc = () => setContext(KEY, new Toc());

export function listed(entry: TocEntry | undefined) {
  const toc = getContext<Toc | undefined>(KEY);
  if (!toc || !entry) return;
  const remove = toc.add(entry);
  $effect(() => remove);
}

export type { Toc };
