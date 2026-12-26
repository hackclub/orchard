<script lang="ts">
  import { Button, PageHeader, resourceStatus } from '@orchardlabs/ui';
</script>

<div class="w-full">
  <PageHeader
    title="storefront"
    description="Deployed from main 4 minutes ago"
    status={resourceStatus('running')}
    collapse={false}
  >
    {#snippet actions()}<Button variant="primary">Deploy</Button>{/snippet}
  </PageHeader>
</div>
