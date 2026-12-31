<script lang="ts">
  import type { GridCellProps } from './types';

  let {
    span = 12,
    md = undefined,
    sm = undefined,
    rows = 1,
    fill = false,
    children,
    class: className = ''
  }: GridCellProps = $props();

  const half = $derived(sm ?? (span === 6 || span === 3 || span === 4 ? 3 : 6));
</script>

<div
  class="cell {className}"
  class:cell--fill={fill}
  style:--span={span}
  style:--span-md={md ?? span}
  style:--span-sm={half}
  style:--rows={rows}
>
  {@render children()}
</div>

<style>
  .cell {
    display: flex;
    flex-direction: column;
    gap: var(--gap-card);
    min-width: 0;
  }
  .cell--fill > :global(*) {
    flex: 1 1 auto;
  }
  @container grid (width >= 30rem) {
    .cell {
      grid-column: span var(--span-sm);
    }
  }
  @container grid (width >= 45rem) {
    .cell {
      grid-column: span var(--span-md);
      grid-row: span var(--rows);
    }
  }
  @container grid (width >= 60rem) {
    .cell {
      grid-column: span var(--span);
    }
  }
</style>
