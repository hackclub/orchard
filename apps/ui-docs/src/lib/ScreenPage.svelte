<script lang="ts" module>
  export type View = 'filled' | 'loading' | 'empty' | 'error';
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { Button, CodeBlock, SegmentedControl } from '@orchardlabs/ui';
  import { motionLevel } from '@orchardlabs/ui/motion';
  import { resolveTheme, themeVars } from '@orchardlabs/ui/tokens';
  import { EASE, FADE, tempo } from '@orchardlabs/ui/tokens/springs';
  import { CodeXml, Maximize2, Minimize2 } from 'lucide-svelte';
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

  let last = '';
  const fades = (kind: 'stage' | 'code') => (el: HTMLElement) => {
    $effect(() => {
      const next = `${kind} ${view} ${full}`;
      if (last && last !== next && motionLevel() !== 'off')
        el.animate({ opacity: [0, 1] }, { duration: FADE.in * tempo(), easing: EASE.out });
      last = next;
    });
  };

  function retry() {
    view = 'loading';
    setTimeout(() => {
      if (view === 'loading') view = 'filled';
    }, 900);
  }
</script>

<svelte:head><title>{title} screen · Orchard Design System</title></svelte:head>

<div class="page" class:page--full={full}>
  <div class="bar">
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
    <section id={uid} class="code" aria-label="{title} code" {@attach fades('code')}>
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
        <CodeBlock
          {code}
          syntax="svelte"
          label="{title} source"
          copyable={false}
          lineNumbers
          fill
        />
      {/await}
    </section>
  {:else}
    <div
      class="stage"
      data-screen
      data-truncates
      data-scheme={scheme}
      style={full ? colors : `${colors};--radius-sheet:var(--radius-card)`}
      {@attach fades('stage')}
    >
      {#key view}{@render children(view, retry)}{/key}
    </div>
  {/if}
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    height: calc(100dvh - var(--bar-height));
    min-height: 32rem;
    background: var(--page);
  }
  .page--full {
    position: fixed;
    inset: 0;
    z-index: calc(var(--z-nav) + 1);
    height: auto;
  }
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-4);
    padding: var(--space-2) var(--page-gutter);
  }
  .tools {
    display: flex;
    gap: var(--space-2);
  }
  .stage {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden auto;
    container-type: size;
    --screen-h: 100cqh;
    contain: layout;
    background: var(--bg-app);
    color: var(--text-default);
  }
  .code {
    background: var(--bg-surface);
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-1);
    min-height: 0;
    padding: var(--space-1);
  }
  .code-bar {
    display: flex;
    align-items: center;
    padding: var(--space-1) calc(var(--inset-card) - 0.375rem);
  }
  @media (width >= 64rem) {
    .page:not(.page--full) {
      --screen-radius: var(--radius-sheet);
    }
    .page:not(.page--full) > :is(.stage, .code) {
      margin: 0 var(--page-gutter) var(--page-gutter);
      border-radius: calc(var(--screen-radius) * var(--corner-scale));
      corner-shape: var(--corner);
      box-shadow: var(--elev-1);
    }
  }
</style>
