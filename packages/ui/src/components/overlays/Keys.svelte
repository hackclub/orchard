<script lang="ts">
  import './overlays.css';

  let { keys }: { keys: readonly string[] } = $props();
</script>

<span class="ui-kbds">
  {#each keys as key, i (i)}<kbd class="ui-kbd">{key}</kbd>{/each}
</span>
