<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import Project from './Project.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<Project {view} {retry} />{/snippet}
</ScreenPage>
