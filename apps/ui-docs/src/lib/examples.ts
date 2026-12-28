import type { Component } from 'svelte';
import { sentenceCase } from './nav';

export type Moving = Component<{ turn: number }, { replay?: () => void }>;

export type Example = { title: string; component: Component; code: string; moving?: Moving };

const modules = import.meta.glob<{ default: Component }>([
  '/src/routes/components/*/*/[A-Z]*.svelte',
  '!**/Motion.svelte'
]);
const sources = import.meta.glob<string>(
  ['/src/routes/components/*/*/[A-Z]*.svelte', '!**/Motion.svelte'],
  { query: '?raw', import: 'default' }
);

const movings = import.meta.glob<{ default: Moving }>('/src/routes/components/*/*/Motion.svelte');

function nameOf(path: string): string {
  return path.split('/').pop()!.replace('.svelte', '');
}

function titleOf(name: string): string {
  return sentenceCase(name.replace(/(?<=[a-z])(?=[A-Z])/g, '-').toLowerCase());
}

export async function examplesOf(route: string): Promise<Example[]> {
  const paths = Object.keys(modules)
    .filter((path) => path.startsWith(`/src/routes${route}/`))
    .sort(
      (a, b) =>
        Number(nameOf(b) === 'Preview') - Number(nameOf(a) === 'Preview') || a.localeCompare(b)
    );
  return Promise.all(
    paths.map(async (path) => {
      const [module, code] = await Promise.all([modules[path](), sources[path]()]);
      const preview = nameOf(path) === 'Preview';
      const moving = preview ? await movings[`/src/routes${route}/Motion.svelte`]?.() : undefined;
      return {
        title: titleOf(nameOf(path)),
        component: module.default,
        code: code.trim(),
        moving: moving?.default
      };
    })
  );
}
