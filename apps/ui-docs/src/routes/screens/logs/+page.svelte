<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import Logs from './Logs.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<Logs {view} {retry} />{/snippet}
</ScreenPage>
