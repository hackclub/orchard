<script lang="ts">
  import { Button, MetricPanel } from '@orchardlabs/ui';
  import { Pause, Play } from 'lucide-svelte';
  import { cpu, NOW, percent } from '../samples';

  const SPAN = 2 * 60_000;
  let now = $state(NOW);
  let paused = $state(false);

  $effect(() => {
    const timer = setInterval(() => (now += 2000), 2000);
    return () => clearInterval(timer);
  });

  const all = cpu({ span: 30 * 60_000, step: 2000, end: NOW + 30 * 60_000 });
  const series = $derived(
    all.map((item) => ({
      ...item,
      points: item.points.filter(({ x }) => x > now - SPAN * 2 && x <= now)
    }))
  );
</script>

<div class="grid w-full gap-3">
  <MetricPanel
    title="CPU"
    {series}
    from={now - SPAN}
    to={now}
    format={percent}
    aggregate="last"
    aggregates={['last', 'avg', 'max']}
    live
    bind:paused
  />
  <div>
    <Button size="sm" icon={paused ? Play : Pause} onclick={() => (paused = !paused)}
      >{paused ? 'Resume' : 'Pause'}</Button
    >
  </div>
</div>
