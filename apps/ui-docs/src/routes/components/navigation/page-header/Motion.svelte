<script lang="ts">
  import { Button, PageHeader, resourceStatus } from '@orchardlabs/ui';
  import { Rocket } from 'lucide-svelte';

  let { turn }: { turn: number } = $props();

  const busy = $derived(turn % 2 === 1);
</script>

<div class="w-full">
  <PageHeader
    title="storefront"
    description={busy ? 'Deploying from main' : 'Deployed from main 4 minutes ago'}
    status={resourceStatus(busy ? 'building' : 'running')}
  >
    {#snippet actions()}
      <Button>Open site</Button>
      <Button variant="primary" icon={Rocket} loading={busy}>Deploy again</Button>
    {/snippet}
  </PageHeader>
</div>
