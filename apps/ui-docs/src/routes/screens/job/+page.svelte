<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import Job from './Job.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<Job {view} {retry} />{/snippet}
</ScreenPage>
