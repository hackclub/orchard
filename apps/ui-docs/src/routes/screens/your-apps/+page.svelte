<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import YourApps from './YourApps.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<YourApps {view} {retry} />{/snippet}
</ScreenPage>
