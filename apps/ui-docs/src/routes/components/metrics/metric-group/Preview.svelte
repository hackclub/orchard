<script lang="ts">
  import { MetricGroup, MetricPanel } from '@orchardlabs/ui';
  import { bytes, cpu, deploys, HOUR, memory, NOW, percent } from '../samples';
</script>

<MetricGroup
  label="Storefront"
  from={NOW - 6 * HOUR}
  to={NOW}
  ranges={[]}
  events={deploys}
  class="w-full"
>
  <MetricPanel title="CPU" series={cpu()} format={percent} height={112} table={false} modes={[]} />
  <MetricPanel
    title="Memory"
    series={memory()}
    format={bytes}
    height={112}
    table={false}
    modes={[]}
  />
</MetricGroup>
