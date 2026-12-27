<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import Jobs from './Jobs.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<Jobs {view} {retry} />{/snippet}
</ScreenPage>
