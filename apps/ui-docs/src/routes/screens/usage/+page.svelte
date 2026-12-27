<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import Usage from './Usage.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<Usage {view} {retry} />{/snippet}
</ScreenPage>
