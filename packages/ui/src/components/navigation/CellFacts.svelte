<script lang="ts">
  import type { CellFactsProps } from '../../contracts';
  import RelativeTime from '../shell/RelativeTime.svelte';
  import { factList, widest } from './facts';

  let {
    until = 'md',
    indent = false,
    facts = [],
    more = undefined,
    children
  }: CellFactsProps = $props();

  const shown = $derived(factList(facts, until));
  const factsUntil = $derived(widest(shown.map((fact) => fact.until)));
  const cellUntil = $derived(widest([factsUntil, more && until]));
</script>

<span class={['cell', cellUntil && `cell--${cellUntil}`, indent && 'cell--indent']}>
  {@render children()}
  {#if cellUntil}
    <span class="more">
      {#if factsUntil}
        <span class="facts until--{factsUntil}">
          {#each shown as { text, date, until: hides, dot }, i (i)}
            <span class="fact until--{hides}"
              >{text}{#if date != null}{text ? ' ' : ''}<RelativeTime {date} />{/if}{#if dot}<span
                  class="until--{dot}">{' ·'}</span
                >{/if}</span
            >{' '}
          {/each}
        </span>
      {/if}
      {#if more}<span class="extra until--{until}">{@render more()}</span>{/if}
    </span>
  {/if}
</span>

<style>
  .cell,
  .extra {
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
  @container (width >= 30rem) {
    .until--sm {
      display: none;
    }
  }
  @container (width >= 40rem) {
    .until--md {
      display: none;
    }
  }
  @container (width >= 52rem) {
    .until--lg {
      display: none;
    }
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
