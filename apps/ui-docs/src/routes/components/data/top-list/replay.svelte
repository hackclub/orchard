<script lang="ts">
  import { TopList } from '@orchardlabs/ui';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  const counts = [
    [18_240, 9_812, 6_430, 2_115],
    [12_400, 15_960, 6_120, 8_340],
    [18_240, 5_100, 9_720, 3_050]
  ];
  let step = $state(0);
  const items = $derived(
    [
      { id: 'menu', label: '/menu' },
      { id: 'orders', label: '/api/orders' },
      { id: 'cart', label: '/cart' },
      { id: 'checkout', label: '/checkout' }
    ]
      .map((item, i) => ({ ...item, value: counts[step][i] }))
      .sort((a, b) => b.value - a.value)
  );

  $effect(() => {
    void run;
    return play([() => (step = 1), () => (step = 2), () => (step = 0)], 1200);
  });
</script>

<TopList {items} format={(value) => value.toLocaleString('en')} label="Requests by path" />
