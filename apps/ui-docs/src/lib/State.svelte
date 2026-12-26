<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    label,
    align = 'center',
    ground = 'surface',
    children
  }: {
    label: string;
    align?: 'center' | 'start' | 'fill';
    ground?: 'surface' | 'app';
    children: Snippet;
  } = $props();

  const place = $derived(
    { center: 'place-items-center', start: 'items-start', fill: 'items-center' }[align]
  );
</script>

<figure class="m-0 grid min-w-0 grid-cols-1 grid-rows-[1fr_auto] gap-2.5">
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
