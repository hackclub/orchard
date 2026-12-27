<script lang="ts">
  import { SegmentedControl } from '@orchardlabs/ui';

  let period = $state('week');
</script>

<SegmentedControl
  focusRing="slide"
  label="Chart period"
  bind:value={period}
  options={[
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' }
  ]}
/>
