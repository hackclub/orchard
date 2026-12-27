<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import Database from './Database.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<Database {view} {retry} />{/snippet}
</ScreenPage>
