import type { Component } from 'svelte';

const tiles = import.meta.glob<{ default: Component }>('/src/lib/tiles/*.svelte', { eager: true });
const previews = import.meta.glob<{ default: Component }>(
  '/src/routes/components/*/*/Preview.svelte',
  { eager: true }
);

export const tileOf = (route: string) =>
  (
    tiles[`/src/lib/tiles/${route.split('/').at(-1)}.svelte`] ??
    previews[`/src/routes${route}/Preview.svelte`]
  )?.default;
