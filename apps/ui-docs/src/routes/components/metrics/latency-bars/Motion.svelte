<script lang="ts">
  import { LatencyBars } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const slow = $derived(turn % 2);
  const routes = $derived([
    { id: 'orders', label: '/api/orders', p50: 180, p90: 420, p95: 610, max: 980 },
    {
      id: 'export',
      label: '/api/orders/export',
      p50: slow ? 320 : 64,
      p90: slow ? 720 : 130,
      p95: slow ? 1_100 : 190,
      max: 2_340
    },
    { id: 'menu', label: '/menu', p50: 9, p90: 21, p95: 34, max: 72 }
  ]);
</script>

<LatencyBars items={routes} label="Response time by route" />
