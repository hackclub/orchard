<script lang="ts">
  import { Button, arrive, depart, resize } from '@orchardlabs/ui';
  import { Check } from 'lucide-svelte';

  const steps = [
    ['Clone repository', '2 s'],
    ['Restore build cache', '4 s'],
    ['Install dependencies', '31 s'],
    ['Build', '52 s'],
    ['Push image', '14 s'],
    ['Health check', '5 s']
  ];

  let all = $state(false);
  const shown = $derived(all ? steps : steps.slice(0, 2));
  const uid = $props.id();
</script>

<div class="grid gap-4">
  <div class="panel" data-surface="card" {@attach resize()}>
    <ol id={uid} class="steps" aria-label="Build steps">
      {#each shown as [name, time] (name)}
        <li in:arrive out:depart>
          <Check size={16} aria-hidden="true" />
          <span class="min-w-0 truncate">{name}</span>
          <span class="time tabular-nums">{time}</span>
        </li>
      {/each}
    </ol>
  </div>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <p class="total tabular-nums">Finished in 1 min 48 s</p>
    <Button aria-expanded={all} aria-controls={uid} onclick={() => (all = !all)}>
      {all ? 'Show first steps' : 'Show all steps'}
    </Button>
  </div>
</div>

<style>
  .panel {
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--depth-sheen), var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .steps {
    position: relative;
    display: grid;
    padding: var(--space-2) var(--card-pad);
  }
  .steps li {
    display: grid;
    grid-template-columns: 1rem minmax(0, 1fr) auto;
    gap: var(--space-3);
    align-items: center;
    height: 2.25rem;
    color: var(--text-default);
    font-size: var(--text-callout);
  }
  .steps :global(svg) {
    color: var(--status-success);
  }
  .time,
  .total {
    color: var(--text-muted);
    font-size: var(--text-footnote);
  }
</style>
