<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import UserSettings from './UserSettings.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<UserSettings {view} {retry} />{/snippet}
</ScreenPage>
