<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import OrgSettings from './OrgSettings.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<OrgSettings {view} {retry} />{/snippet}
</ScreenPage>
