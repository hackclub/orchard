<script lang="ts">
  import ScreenPage from '$lib/ScreenPage.svelte';
  import SignIn from './SignIn.svelte';
</script>

<ScreenPage>
  {#snippet children(view, retry)}<SignIn {view} {retry} />{/snippet}
</ScreenPage>
