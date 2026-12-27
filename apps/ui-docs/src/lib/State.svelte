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
</script>

<figure
  data-long={/^long/i.test(label) || undefined}
  class="m-0 grid min-w-0 grid-cols-1 content-start gap-3"
>
  <figcaption class="text-callout text-muted first-letter:uppercase">{label}</figcaption>
  <div
    class="grid min-h-8 min-w-0 grid-cols-1 content-center [:where(&)>*]:max-w-full [:where(&)>*]:min-w-0 {align ===
    'fill'
      ? ''
      : 'justify-items-start'} {ground === 'app' ? 'rounded-card bg-app p-4' : ''}"
  >
    {@render children()}
  </div>
</figure>
