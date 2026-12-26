<script lang="ts">
  import { Button, PageHeader, resourceStatus } from '@orchardlabs/ui';
  import { Rocket } from 'lucide-svelte';
</script>

<div class="w-full">
  <PageHeader
    title="storefront"
    description="Deployed from main 4 minutes ago"
    status={resourceStatus('running')}
  >
    {#snippet actions()}
      <Button>Open site</Button>
      <Button variant="primary" icon={Rocket}>Deploy again</Button>
    {/snippet}
  </PageHeader>
</div>
