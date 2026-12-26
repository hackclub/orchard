import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const port = process.env.PORT ? Number(process.env.PORT) : undefined;

export default defineConfig({
  plugins: [tailwindcss(), sveltekit()],
  server: { port, fs: { allow: ['../../packages/ui'] } }
});
