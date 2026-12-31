<script lang="ts">
  import type { GridProps } from './types';

  let { align = 'stretch', children, class: className = '' }: GridProps = $props();
</script>

<div class="frame {className}">
  <div class="grid grid--{align}">{@render children()}</div>
</div>

<style>
  .frame {
    container: grid / inline-size;
    min-width: 0;
  }
  .grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-card);
  }
  .grid--start {
    align-items: start;
  }
  @container grid (width >= 30rem) {
    .grid {
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }
  }
  @container grid (width >= 45rem) {
    .grid {
      grid-template-columns: repeat(12, minmax(0, 1fr));
    }
  }
</style>
