<script lang="ts">
  import { getContext, type Snippet } from 'svelte';
  import { ToastViewport } from '@orchardlabs/ui';
  import Shell from './Shell.svelte';

  let { page, children }: { page: string; children: Snippet } = $props();

  const embedded = getContext<boolean | undefined>('embedded');
</script>

<svelte:head>
  {#if !embedded}<title>{page} · Orchard UI</title>{/if}
</svelte:head>

{#if embedded}
  <Shell {page}>{@render children()}</Shell>
{:else}
  <div class="screen"><Shell {page}>{@render children()}</Shell></div>
{/if}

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
