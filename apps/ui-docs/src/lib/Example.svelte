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

<section aria-label={title} class="grid min-w-0 gap-4">
  {#if title !== 'Preview'}<h2 class="text-title-3 text-fg">{title}</h2>{/if}
  <div class="frame overflow-clip rounded-panel border border-edge bg-surface">
    <div
      class="flex items-end justify-between border-b border-edge pr-3 pl-2.5 [&>[role=tablist]]:-mb-px"
    >
      <Tabs
        tabs={[
          { id: 'preview', label: 'Preview' },
          { id: 'code', label: 'Code' }
        ]}
        bind:value={view}
        variant="underline"
        label="{title} view"
      />
      <span class="self-center"><CopyButton text={code} label="Copy code" /></span>
    </div>
    <div class="relative isolate">
      <div
        role="tabpanel"
        aria-label="{title} demo"
        class="grid min-h-56 grid-cols-1 place-items-center bg-app p-4 sm:min-h-64 sm:p-10 {view ===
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
          class="absolute inset-0 overflow-auto rounded-b-[calc(var(--radius-panel)-1px)] p-5"
        >
          <Code {code} />
        </div>
      {/if}
    </div>
  </div>
</section>

<style>
  .frame :global([role='tab']:focus-visible),
  .frame [role='tabpanel']:focus-visible {
    outline-offset: -2px;
  }
</style>
