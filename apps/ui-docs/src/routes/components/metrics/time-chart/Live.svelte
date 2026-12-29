<script lang="ts">
  import { TimeChart } from '@orchardlabs/ui';
  import { NOW, percent, cpu } from '../samples';

  const SPAN = 2 * 60_000;
  let now = $state(NOW);

  $effect(() => {
    const timer = setInterval(() => (now += 2000), 2000);
    return () => clearInterval(timer);
  });

  const all = cpu({ span: 30 * 60_000, step: 2000, end: NOW + 30 * 60_000 });
  const series = $derived(
    all.map((item) => ({
      ...item,
      points: item.points.filter(({ x }) => x > now - SPAN * 1.5 && x <= now)
    }))
  );
</script>

<TimeChart
  {series}
  from={now - SPAN}
  to={now}
  label="CPU"
  format={percent}
  ranges={[]}
  live
  class="w-full"
/>
