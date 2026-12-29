<script lang="ts">
  import { MetricGroup, TimeChart } from '@orchardlabs/ui';
  import { cpu, errorRate, HOUR, NOW, percent } from '../../routes/components/metrics/samples';

  const range = { from: NOW - 6 * HOUR, to: NOW };
</script>

<div class="w-64">
  <MetricGroup label="Storefront" {...range} toolbar={false} columns={1}>
    <TimeChart label="CPU" series={cpu().slice(0, 1)} format={percent} height={76} />
    <TimeChart label="Error rate" series={errorRate()} format={percent} height={76} />
  </MetricGroup>
</div>
