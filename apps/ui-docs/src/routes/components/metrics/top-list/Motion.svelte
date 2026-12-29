<script lang="ts">
  import { TopList } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const COUNTS = [
    { menu: 18_240, orders: 9_812, cart: 6_430, checkout: 2_115 },
    { menu: 18_610, orders: 10_240, cart: 6_502, checkout: 12_870 }
  ];
  const PATHS = { menu: '/menu', orders: '/api/orders', cart: '/cart', checkout: '/checkout' };
  const items = $derived(
    Object.entries(COUNTS[turn % COUNTS.length])
      .map(([id, value]) => ({ id, label: PATHS[id as keyof typeof PATHS], value }))
      .sort((a, b) => b.value - a.value)
  );
</script>

<TopList {items} format={(value) => value.toLocaleString('en')} label="Requests by path" />
