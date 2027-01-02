<script lang="ts">
  import { ZoomOut } from '@lucide/svelte';
  import IconButton from '../forms/IconButton.svelte';
  import { appear, vanish } from './chart-motion.svelte';

  let { onclick }: { onclick: () => void } = $props();
</script>

<div class="reset" in:appear out:vanish>
  <IconButton
    size="sm"
    variant="secondary"
    icon={ZoomOut}
    label="Reset zoom"
    onclick={() => onclick()}
  />
</div>

<style>
  .reset {
    position: absolute;
    top: var(--space-1);
    right: 0;
    z-index: 1;
  }
</style>
