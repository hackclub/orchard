import adapter from '@sveltejs/adapter-auto';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

const config = {
  preprocess: vitePreprocess(),
  kit: { adapter: adapter(), outDir: process.env.UI_DOCS_OUT ?? '.svelte-kit' }
};

export default config;
