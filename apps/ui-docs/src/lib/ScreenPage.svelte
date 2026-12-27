<script lang="ts" module>
  export type View = 'filled' | 'loading' | 'empty' | 'error';
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { Button, SegmentedControl } from '@orchardlabs/ui';
  import { resolveTheme, themeVars } from '@orchardlabs/ui/tokens';
  import { CodeXml, Maximize2, Minimize2 } from 'lucide-svelte';
  import Code from './Code.svelte';
  import CopyButton from './CopyButton.svelte';
  import { screens } from './nav';
  import { theme } from './theme.svelte';

  let { children }: { children: Snippet<[View, () => void]> } = $props();

  const sources = import.meta.glob<string>('/src/routes/screens/**/[A-Z]*.svelte', {
    query: '?raw',
    import: 'default'
  });
  const views = [
    { value: 'filled', label: 'Filled' },
    { value: 'loading', label: 'Loading' },
    { value: 'empty', label: 'Empty' },
    { value: 'error', label: 'Error' }
  ];

  const uid = $props.id();
  let view = $state<View>('filled');
  let codeOpen = $state(false);
  let full = $state(false);
  let file = $state('page');
  let room = $state(0);
  let bar = $state(0);

  const path = $derived(page.url.pathname);
  const title = $derived(screens.find(({ href }) => href === path)?.title ?? 'Screen');
  const own = $derived(Object.keys(sources).find((key) => key.startsWith(`/src/routes${path}/`)));
  const source = $derived(own ? sources[own]() : Promise.resolve(''));
  const shell = $derived(sources['/src/routes/screens/Shell.svelte']());
  const files = $derived(
    source.then((code) =>
      code.includes('Shell.svelte')
        ? [
            { value: 'page', label: 'Page' },
            { value: 'shell', label: 'Shell' }
          ]
        : []
    )
  );
  const shown = $derived(file === 'shell' ? shell : source);
  const scheme = $derived(theme.dark ? 'dark' : 'light');
  const colors = $derived(
    Object.entries(
      themeVars(resolveTheme(theme.hue === null ? {} : { accent: { hue: theme.hue } }), scheme)
    )
      .map(([name, value]) => `${name}:${value}`)
      .join(';')
  );

  function retry() {
    view = 'loading';
    setTimeout(() => {
      if (view === 'loading') view = 'filled';
    }, 900);
  }
</script>

<svelte:head><title>{title} screen · Orchard Design System</title></svelte:head>

<div class="page" class:page--full={full} bind:clientHeight={room}>
  <div class="bar" bind:offsetHeight={bar}>
    <SegmentedControl
      label="Screen state"
      options={views}
      value={view}
      onchange={(value) => (view = value as View)}
    />
    <div class="tools">
      <Button
        icon={CodeXml}
        aria-expanded={codeOpen}
        aria-controls={uid}
        onclick={() => (codeOpen = !codeOpen)}>{codeOpen ? 'Hide code' : 'Show code'}</Button
      >
      <Button icon={full ? Minimize2 : Maximize2} onclick={() => (full = !full)}>
        {full ? 'Exit full screen' : 'Full screen'}
      </Button>
    </div>
  </div>

  {#if codeOpen}
    <section id={uid} class="code" aria-label="{title} code">
      {#await Promise.all([shown, files]) then [code, tabs]}
        <div class="code-bar">
          {#if tabs.length}
            <SegmentedControl
              size="sm"
              label="File"
              options={tabs}
              value={file}
              onchange={(value) => (file = value)}
            />
          {/if}
          <span class="ml-auto"><CopyButton text={code} label="Copy code" /></span>
        </div>
        <div class="code-body" tabindex="0" role="region" aria-label="{title} source">
          <Code {code} />
        </div>
      {/await}
    </section>
  {:else}
    <div
      class="stage"
      data-screen
      data-truncates
      data-scheme={scheme}
      style="{colors};--screen-h:{room - bar}px"
    >
      {#key view}{@render children(view, retry)}{/key}
    </div>
  {/if}
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    height: calc(100dvh - 3.5rem);
    min-height: 32rem;
    background: var(--page);
  }
  .page--full {
    position: fixed;
    inset: 0;
    z-index: 40;
    height: auto;
  }
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 1rem;
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--border-default);
  }
  .tools {
    display: flex;
    gap: 0.5rem;
  }
  .stage {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden auto;
    contain: layout;
    background: var(--bg-app);
    color: var(--text-default);
  }
  .code {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  .code-bar {
    display: flex;
    align-items: center;
    padding: 0.75rem 1rem 0;
  }
  .code-body {
    flex: 1;
    min-height: 0;
    padding: 0.75rem 1.5rem 1.5rem;
    overflow: auto;
  }
  .code-body:focus-visible {
    outline-offset: -2px;
  }
</style>
