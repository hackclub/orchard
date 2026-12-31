<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { ZoomOut } from '@lucide/svelte';
  import Tooltip from '../overlays/Tooltip.svelte';
  import { appear, vanish } from './chart-motion.svelte';

  let { onclick }: { onclick: () => void } = $props();
</script>

<div class="reset" in:appear out:vanish>
  <Tooltip text="Reset zoom">
    <button type="button" class="undo" aria-label="Reset zoom" onclick={() => onclick()}
      ><Icon icon={ZoomOut} text="footnote" /></button
    >
  </Tooltip>
</div>

<style>
  .reset {
    position: absolute;
    top: var(--space-1);
    right: 0;
    z-index: 1;
  }
  .undo {
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: 0;
    border-radius: var(--radius-control-sm);
    corner-shape: var(--corner-capsule);
    background: var(--float-hover);
    color: var(--text-default);
    cursor: pointer;
  }
  @media (hover: hover) and (pointer: fine) {
    .undo:hover {
      background: var(--bg-active);
    }
  }
</style>
