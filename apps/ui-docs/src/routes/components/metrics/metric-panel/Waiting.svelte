<script lang="ts">
  import { MetricPanel, SegmentedControl } from '@orchardlabs/ui';
  import type { ChartStatus } from '@orchardlabs/ui/components/data/types.ts';
  import { cpu, HOUR, NOW, percent } from '../samples';

  let status = $state<ChartStatus>('loading');
</script>

<div class="grid w-full gap-3">
  <SegmentedControl
    label="State"
    size="sm"
    value={status}
    onchange={(next) => (status = next as ChartStatus)}
    options={[
      { value: 'loading', label: 'Loading' },
      { value: 'ready', label: 'Ready' },
      { value: 'reconnecting', label: 'Reconnecting' },
      { value: 'error', label: 'Failed' }
    ]}
  />
  <MetricPanel
    title="CPU"
    series={status === 'loading' || status === 'error' ? [] : cpu()}
    from={NOW - 6 * HOUR}
    to={NOW}
    format={percent}
    aggregate="avg"
    table={false}
    seriesCount={3}
    {status}
    onretry={() => (status = 'ready')}
  />
</div>
