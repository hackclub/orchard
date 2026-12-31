<script lang="ts">
  import { Card, StatGroup } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-xs">
  <Card>
    <StatGroup
      label="Requests"
      value="214"
      unit="/s"
      detail="12% more than yesterday"
      items={[
        { label: 'CPU', value: '0.4', unit: 'of 2 cores', meter: 0.2 },
        { label: 'Memory', value: '3.4', unit: 'of 4 GB', meter: 0.85 }
      ]}
    />
  </Card>
</div>
