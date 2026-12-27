import type { Component } from 'svelte';

const pages = import.meta.glob<{ default: Component }>('/src/routes/components/*/*/+page.svelte', {
  eager: true
});

export const pageOf = (route: string) => pages[`/src/routes${route}/+page.svelte`]?.default;
