<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ToastViewport } from '@orchardlabs/ui';
  import Shell from './Shell.svelte';

  let { page, children }: { page: string; children: Snippet } = $props();
</script>

<svelte:head>
  <title>{page} · Orchard Design System</title>
</svelte:head>

<div class="screen"><Shell {page}>{@render children()}</Shell></div>

<ToastViewport />

<style>
  .screen {
    --screen-h: max(36rem, calc(100dvh - 8.5rem));
    height: var(--screen-h);
    overflow: hidden auto;
    border-radius: calc(var(--radius-widget) * var(--corner-scale));
    corner-shape: var(--corner);
    box-shadow: var(--shadow-raised);
  }
</style>
