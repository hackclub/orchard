<script lang="ts">
  import { Alert, Button } from '@orchardlabs/ui';
  import type { View } from './Example.svelte';

  let { title, code, view = $bindable() }: { title: string; code: string; view: View } = $props();

  function retry() {
    view = 'loading';
    setTimeout(() => {
      if (view === 'loading') view = 'filled';
    }, 900);
  }
</script>

<Alert tone="error" {title}>
  <p>The server took longer than 10 seconds to answer. Nothing was changed.</p>
  <p class="mt-1 font-mono text-caption text-muted select-all">{code}</p>
  {#snippet actions()}
    <Button size="sm" onclick={retry}>Try again</Button>
  {/snippet}
</Alert>
