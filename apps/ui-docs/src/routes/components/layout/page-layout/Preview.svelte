<script lang="ts">
  import { Button, Card, Grid, GridCell, PageHeader, PageLayout, StatGroup } from '@orchardlabs/ui';
</script>

<PageLayout flush>
  {#snippet header()}
    <PageHeader title="storefront" status={{ kind: 'success', label: 'Running' }}>
      {#snippet actions()}<Button size="sm">Redeploy</Button>{/snippet}
    </PageHeader>
  {/snippet}
  <Grid>
    <GridCell span={8} sm={6}>
      <Card>
        <StatGroup
          label="Requests"
          value="214"
          unit="/s"
          size="hero"
          detail="12% more than yesterday"
        />
      </Card>
    </GridCell>
    <GridCell span={4} sm={6}>
      <Card>
        <StatGroup
          label="Memory"
          value="52%"
          unit="of 4 GB"
          items={[
            { label: 'CPU', value: '0.4', unit: 'cores', meter: 0.2 },
            { label: 'Disk', value: '83%', meter: 0.83 }
          ]}
        />
      </Card>
    </GridCell>
  </Grid>
</PageLayout>
