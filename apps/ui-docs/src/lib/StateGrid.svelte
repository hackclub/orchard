<script lang="ts">
  import type { Snippet } from 'svelte';

  let { columns = 3, children }: { columns?: 1 | 2 | 3; children: Snippet } = $props();
</script>

<div class="states" data-columns={columns}>
  {@render children()}
</div>

<style>
  .states {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1.5rem 1rem;
  }
  @media (width < 40rem) {
    .states[data-columns='3'] {
      display: flex;
      flex-wrap: wrap;
    }
    .states[data-columns='3'] > :global(figure) {
      flex: 0 0 calc(50% - 0.5rem);
      min-width: fit-content;
      max-width: 100%;
    }
    .states[data-columns='3']
      > :global(
        :is(
          figure[data-long],
          figure:has(
            .control,
            .area,
            .select,
            .trigger,
            .seg,
            .notice,
            .choice,
            .choices--list,
            .track,
            .shown,
            .flex-wrap
          )
        )
      ) {
      flex-basis: 100%;
      min-width: 0;
    }
  }
  @media (width >= 40rem) {
    .states {
      gap: 2rem;
    }
    .states:not([data-columns='1']) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (width >= 64rem) {
    .states[data-columns='3'] {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
