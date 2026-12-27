<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import NewApp from './NewApp.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<NewApp {view} {retry} />{/snippet}
</ScreenPage>
