<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import Setup from './Setup.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<Setup {view} {retry} />{/snippet}
</ScreenPage>
