import { readFileSync } from 'node:fs';
import { compile, compileModule } from 'svelte/compiler';
import ts from 'typescript';
import { defineConfig } from 'vitest/config';

const svelte = {
  name: 'svelte-server',
  enforce: 'pre' as const,
  load(id: string) {
    const filename = id.split('?')[0];
    if (filename.endsWith('.svelte')) {
      const { js } = compile(readFileSync(filename, 'utf8'), { filename, generate: 'server' });
      return { code: js.code, map: js.map };
    }
    if (/\.svelte\.[jt]s$/.test(filename)) {
      const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
        compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext }
      });
      return compileModule(outputText, { filename, generate: 'server' }).js.code;
    }
  }
};

export default defineConfig({
  plugins: [svelte],
  ssr: { resolve: { conditions: ['svelte', 'module', 'node', 'development|production'] } },
  test: {
    include: ['test/**/*.test.ts'],
    server: { deps: { inline: ['melt', 'runed', '@lucide/svelte'] } }
  }
});
