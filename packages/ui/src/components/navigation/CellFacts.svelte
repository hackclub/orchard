<script lang="ts">
  import type { CellFactsProps } from '../../contracts';

  let {
    until = 'md',
    indent = false,
    facts = [],
    more = undefined,
    children
  }: CellFactsProps = $props();

  const shown = $derived(facts.filter((fact) => !!fact));
</script>

<span class="cell cell--{until}" class:cell--indent={indent}>
  {@render children()}
  {#if shown.length || more}
    <span class="more">
      {#if shown.length}
        <span class="facts">
          {#each shown as fact, i (i)}
            <span class="fact">{fact}{i < shown.length - 1 ? ' ·' : ''}</span>{' '}
          {/each}
        </span>
      {/if}
      {@render more?.()}
    </span>
  {/if}
</span>

<style>
  .cell {
    display: contents;
  }
  .more {
    display: none;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--gap-related);
    min-width: 0;
    margin-top: calc(var(--space-1) * -1);
    padding-bottom: var(--space-2);
  }
  .cell--indent .more {
    padding-left: calc(var(--space-8) + var(--gap-row));
  }
  .facts {
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .fact {
    display: inline-block;
    max-width: 100%;
    overflow-wrap: anywhere;
  }
  @container (width < 30rem) {
    .cell--sm {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }
    .cell--sm .more {
      display: flex;
    }
  }
  @container (width < 40rem) {
    .cell--md {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }
    .cell--md .more {
      display: flex;
    }
  }
  @container (width < 52rem) {
    .cell--lg {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }
    .cell--lg .more {
      display: flex;
    }
  }
</style>
