<script lang="ts">
  import { TopList } from '@orchardlabs/ui';

  const items = [
    { id: 'menu', label: '/menu', value: 18_240 },
    { id: 'orders', label: '/api/orders', value: 9_812 },
    { id: 'cart', label: '/cart', value: 6_430 },
    { id: 'checkout', label: '/checkout', value: 2_115 }
  ];
</script>

<TopList {items} format={(value) => value.toLocaleString('en')} label="Requests by path" />
