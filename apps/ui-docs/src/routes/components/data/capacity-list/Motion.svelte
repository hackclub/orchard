<script lang="ts">
  import { CapacityList } from '@orchardlabs/ui';
  import { bytes } from '../samples';

  let { turn }: { turn: number } = $props();

  const USED = [
    [412, 430, 247],
    [890, 280, 120],
    [990, 470, 180]
  ];
  const used = $derived(USED[turn % USED.length]);
  const items = $derived([
    { id: 'web', label: 'web', value: used[0], max: 1024 },
    { id: 'worker', label: 'worker', value: used[1], max: 512 },
    { id: 'cache', label: 'cache', value: used[2], max: 256 }
  ]);
</script>

<CapacityList {items} format={bytes} label="Memory by service" />
