import type { Component } from 'svelte';
import { sentenceCase } from './nav';

export type Example = { title: string; component: Component; code: string };

const NOT_EXAMPLES = ['Tile'];

const modules = import.meta.glob<{ default: Component }>(
  '/src/routes/components/*/*/[A-Z]*.svelte'
);
const sources = import.meta.glob<string>('/src/routes/components/*/*/[A-Z]*.svelte', {
  query: '?raw',
  import: 'default'
});

function nameOf(path: string): string {
  return path.split('/').pop()!.replace('.svelte', '');
}

function titleOf(name: string): string {
  return sentenceCase(name.replace(/(?<=[a-z])(?=[A-Z])/g, '-').toLowerCase());
}

export async function examplesOf(route: string): Promise<Example[]> {
  const paths = Object.keys(modules)
    .filter(
      (path) => path.startsWith(`/src/routes${route}/`) && !NOT_EXAMPLES.includes(nameOf(path))
    )
    .sort(
      (a, b) =>
        Number(nameOf(b) === 'Preview') - Number(nameOf(a) === 'Preview') || a.localeCompare(b)
    );
  return Promise.all(
    paths.map(async (path) => {
      const [module, code] = await Promise.all([modules[path](), sources[path]()]);
      return { title: titleOf(nameOf(path)), component: module.default, code: code.trim() };
    })
  );
}
