import type { Component } from 'svelte';

const pages = import.meta.glob<{ default: Component }>('/src/routes/components/*/*/+page.svelte', {
  eager: true
});
const sources = import.meta.glob<string>('/src/routes/components/*/*/Preview.svelte', {
  query: '?raw',
  import: 'default',
  eager: true
});

export const pageOf = (route: string) => pages[`/src/routes${route}/+page.svelte`]?.default;
export const codeOf = (route: string) => sources[`/src/routes${route}/Preview.svelte`]?.trim();
