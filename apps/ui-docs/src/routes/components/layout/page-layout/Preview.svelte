<script lang="ts">
  import { Card, PageHeader, PageLayout, StatGroup } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-xs">
  <PageLayout flush>
    {#snippet header()}
      <PageHeader title="storefront" status={{ kind: 'success', label: 'Running' }} />
    {/snippet}
    <Card>
      <StatGroup label="Requests" value="214" unit="/s" detail="12% more than yesterday" />
    </Card>
  </PageLayout>
</div>
