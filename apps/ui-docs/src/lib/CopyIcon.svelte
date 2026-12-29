<script lang="ts">
  import { Check, Copy, X } from 'lucide-svelte';
  import { getCopier, type CopyStatus } from './copy.svelte';

  let { size = 16 }: { size?: number } = $props();

  const copier = getCopier();
  const ICONS: [CopyStatus, typeof Copy][] = [
    ['idle', Copy],
    ['copied', Check],
    ['failed', X]
  ];
</script>

<span class="icon" style:width="{size}px" style:height="{size}px" aria-hidden="true">
  {#each ICONS as [status, Icon] (status)}
    <span data-on={copier.status === status || undefined}><Icon {size} /></span>
  {/each}
</span>

<style>
  .icon {
    display: grid;
    flex-shrink: 0;
  }
  .icon > span {
    display: flex;
    grid-area: 1 / 1;
    opacity: 0;
    scale: calc(1 - 0.4 * var(--motion-move));
    transition:
      opacity var(--fade-out) var(--curve-out),
      scale calc(var(--spring-snap-duration) * var(--motion-move)) var(--spring-snap);
  }
  .icon > span[data-on] {
    opacity: 1;
    scale: 1;
  }
</style>
