import { compile, compileModule } from 'svelte/compiler';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    {
      name: 'svelte-server',
      transform(code, id) {
        if (!id.endsWith('.svelte')) return;
        return compile(code, { filename: id, generate: 'server', css: 'external' }).js;
      }
    },
    {
      name: 'svelte-server-modules',
      enforce: 'post',
      transform(code, id) {
        if (!id.endsWith('.svelte.ts')) return;
        return compileModule(code, { filename: id, generate: 'server' }).js;
      }
    }
  ],
  test: { server: { deps: { inline: ['lucide-svelte'] } } }
});
