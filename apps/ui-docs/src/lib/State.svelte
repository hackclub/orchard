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
  data-surface="card"
  data-long={/^long/i.test(label) || undefined}
  data-ground={align === 'fill' ? 'app' : ground}
>
  <figcaption class="first-letter:uppercase">{label}</figcaption>
  <div class="sample" data-align={align}>{@render children()}</div>
</figure>

<style>
  figure {
    display: grid;
    grid-template-rows: auto 1fr;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-row);
    box-sizing: border-box;
    min-width: 0;
    margin: 0;
    padding: var(--space-6);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--depth-sheen), var(--bg-surface);
    box-shadow: var(--elev-1);
  }
  figure[data-ground='app'] {
    background: var(--bg-app);
  }
  figcaption {
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .sample {
    --bar-inset: 0px;
    --bar-top: 0px;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: center;
    min-width: 0;
    min-height: var(--space-16);
  }
  .sample[data-align='center'] {
    justify-items: center;
  }
  .sample[data-align='start'] {
    align-content: start;
    justify-items: start;
  }
  @layer base {
    .sample > :global(*) {
      min-width: 0;
      max-width: 100%;
    }
  }
</style>
