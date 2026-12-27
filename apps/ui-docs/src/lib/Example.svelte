<script lang="ts">
  import type { Component } from 'svelte';
  import Frame from './Frame.svelte';

  let {
    title,
    component: Demo,
    code
  }: { title: string; component: Component; code: string } = $props();
</script>

<section aria-label={title} class="grid min-w-0 gap-4">
  {#if title !== 'Preview'}<h2 class="text-title-2 text-fg">{title}</h2>{/if}
  <Frame {code} label={title} center><Demo /></Frame>
</section>

<style>
  .frame :global([role='tab']:focus-visible),
  .frame [role='tabpanel']:focus-visible {
    outline-offset: -2px;
  }
</style>
