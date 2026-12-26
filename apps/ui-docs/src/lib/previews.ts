import type { Component } from 'svelte';

const modules = import.meta.glob<{ default: Component }>(
  '/src/routes/components/*/*/{Preview,Tile}.svelte',
  { eager: true }
);

export function previewOf(route: string): Component | undefined {
  const folder = `/src/routes${route}`;
  return (modules[`${folder}/Tile.svelte`] ?? modules[`${folder}/Preview.svelte`])?.default;
}
