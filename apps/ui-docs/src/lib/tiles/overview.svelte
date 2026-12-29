<script lang="ts">
  import { Sparkline, Stat } from '@orchardlabs/ui';
  import { wave } from '../../routes/components/metrics/samples';

  const points = wave(31, 420, 90, 2);
  const count = (value: number) => Math.round(value).toLocaleString('en');
</script>

<div class="grid w-56 gap-4">
  <Stat label="Requests" {points} format={count} aggregate="avg" chart="none" />
  <Sparkline values={points.map(({ y }) => y)} height={48} tone="accent" />
</div>
