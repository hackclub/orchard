<script lang="ts" module>
  export type CopyStatus = 'idle' | 'copied' | 'failed';
  export const COPY_STATUS = Symbol('copy-status');
</script>

<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { Check, Copy, X } from '@lucide/svelte';
  import { getContext } from 'svelte';

  let { size = 16, strokeWidth = 1.75 }: { size?: number; strokeWidth?: number | string } =
    $props();

  const status = getContext<() => CopyStatus>(COPY_STATUS);
  const FACES = [
    { id: 'idle', icon: Copy },
    { id: 'copied', icon: Check },
    { id: 'failed', icon: X }
  ] as const;
</script>

<span class="mark" style:width="{size}px" style:height="{size}px" aria-hidden="true">
  {#each FACES as face (face.id)}
    {@const Mark = face.icon}
    <span class="face face--{face.id}" class:face--on={status() === face.id}
      ><Icon icon={Mark} {size} /></span
    >
  {/each}
</span>

<style>
  .mark {
    display: grid;
    flex-shrink: 0;
  }
  .face {
    display: grid;
    grid-area: 1 / 1;
    opacity: 0;
    transform: scale(calc(1 - 0.5 * var(--motion-move)));
    transition:
      opacity var(--fade-in) var(--curve-out),
      transform calc(var(--spring-pop-duration) * var(--motion-move)) var(--spring-pop);
  }
  .face--copied {
    color: var(--status-success);
  }
  .face--on {
    opacity: 1;
    transform: none;
  }
</style>
