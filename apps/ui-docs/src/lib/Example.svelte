<script lang="ts">
  import type { Component } from 'svelte';
  import { Tabs } from '@orchardlabs/ui';
  import Code from './Code.svelte';
  import CopyButton from './CopyButton.svelte';

  let {
    title,
    component: Demo,
    code
  }: { title: string; component: Component; code: string } = $props();

  let view = $state<'preview' | 'code'>('preview');
</script>

<section aria-label={title} class="grid min-w-0 gap-3">
  <div class="flex h-9 items-center gap-3">
    {#if title !== 'Preview'}<h2 class="text-title-3 text-fg">{title}</h2>{/if}
    <div
      class="ml-auto flex items-center gap-2 pointer-coarse:gap-3 {title === 'Preview'
        ? 'w-full'
        : ''}"
    >
      <Tabs
        tabs={[
          { id: 'preview', label: 'Preview' },
          { id: 'code', label: 'Code' }
        ]}
        bind:value={view}
        variant="toolbar"
        label="{title} view"
      />
      <span class={title === 'Preview' ? 'ml-auto' : ''}>
        <CopyButton text={code} label="Copy code" />
      </span>
    </div>
  </div>
  <div class="relative isolate rounded-panel border border-edge bg-surface">
    <div
      role="tabpanel"
      aria-label="{title} demo"
      class="grid min-h-72 grid-cols-1 place-items-center p-4 sm:min-h-[22rem] sm:p-10 {view ===
      'preview'
        ? ''
        : 'invisible'}"
    >
      <Demo />
    </div>
    {#if view === 'code'}
      <div
        role="tabpanel"
        aria-label="{title} code"
        tabindex="0"
        class="absolute inset-0 overflow-auto rounded-[inherit] p-5 sm:p-6"
      >
        <Code {code} />
      </div>
    {/if}
  </div>
</section>
