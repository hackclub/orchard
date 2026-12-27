<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import Members from './Members.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<Members {view} {retry} />{/snippet}
</ScreenPage>
