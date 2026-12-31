<script lang="ts">
  import { Card, StatGroup } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-sm">
  <Card>
    <StatGroup
      label="Requests"
      value="214"
      unit="/s"
      size="hero"
      detail="12% more than yesterday"
      items={[
        { label: 'CPU', value: '0.4', unit: 'of 2 cores', meter: 0.2 },
        { label: 'Memory', value: '3.1', unit: 'of 4 GB', meter: 0.78 },
        { label: 'Errors', value: '0.2', unit: '%', trend: [1, 0, 2, 1, 0, 0, 1, 3, 1, 0] }
      ]}
    />
  </Card>
</div>
