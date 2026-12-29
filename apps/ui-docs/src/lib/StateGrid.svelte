<script lang="ts">
  import type { Snippet } from 'svelte';

  let { columns = 3, children }: { columns?: 1 | 2 | 3; children: Snippet } = $props();
</script>

<div class="room">
  <div class="states" data-columns={columns}>
    {@render children()}
  </div>
</div>

<style>
  .room {
    container-type: inline-size;
    width: 100%;
    min-width: 0;
    overflow: clip;
    overflow-clip-margin: var(--space-4);
  }
  :global(.room) + .room {
    margin-top: var(--gap-card);
  }
  .states {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-card);
  }
  @container (width >= 32rem) {
    .states:not([data-columns='1']) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @container (width >= 44rem) {
    .states[data-columns='3'] {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
