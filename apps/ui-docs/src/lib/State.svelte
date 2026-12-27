<script lang="ts">
  import type { Snippet } from 'svelte';
  import { inSheet } from './sheet';

  let {
    label,
    align = 'center',
    children
  }: {
    label: string;
    align?: 'center' | 'start' | 'fill';
    children: Snippet;
  } = $props();

  const sheet = inSheet();
  const place = $derived(
    { center: 'place-items-center', start: 'items-start', fill: 'items-center' }[align]
  );
</script>

{#if sheet}
  <figure class="m-0 grid min-w-0 grid-cols-1 content-start gap-3">
    <figcaption class="text-callout text-muted">{label}</figcaption>
    <div
      class="grid min-h-8 min-w-0 grid-cols-1 content-center [:where(&)>*]:max-w-full [:where(&)>*]:min-w-0 {align ===
      'fill'
        ? ''
        : 'justify-items-start'} {ground === 'app' ? 'rounded-card bg-app p-4' : ''}"
    >
      {@render children()}
    </div>
  </figure>
{:else}
  <figure class="m-0 grid min-w-0 grid-cols-1 grid-rows-[1fr_auto] gap-3">
    <div
      class="grid min-h-30 min-w-0 grid-cols-1 rounded-card border border-edge p-5 [:where(&)>*]:max-w-full [:where(&)>*]:min-w-0 {place} {ground ===
      'app'
        ? 'bg-app'
        : 'bg-surface'}"
    >
      {@render children()}
    </div>
    <figcaption class="text-callout text-muted">{label}</figcaption>
  </figure>
{/if}
