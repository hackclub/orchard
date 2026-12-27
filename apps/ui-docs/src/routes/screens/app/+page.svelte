<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import App from './App.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<App {view} {retry} />{/snippet}
</ScreenPage>
