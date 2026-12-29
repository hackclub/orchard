<script lang="ts">
  import { IslandSheet } from '@orchardlabs/ui';
  import SheetFace from '../SheetFace.svelte';

  let opened = $state(0);
</script>

<div class="relative h-38 w-full max-w-72">
  {#key opened}
    <IslandSheet label="web-1" onclose={() => (opened += 1)}><SheetFace /></IslandSheet>
  {/key}
</div>
