<script lang="ts">
  import { CapacityList } from '@orchardlabs/ui';
  import { bytes } from '../samples';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  const uses = [
    [412, 430, 247],
    [180, 210, 96],
    [890, 370, 180]
  ];
  let step = $state(0);
  const items = $derived([
    { id: 'web', label: 'web', value: uses[step][0], max: 1024 },
    { id: 'worker', label: 'worker', value: uses[step][1], max: 512 },
    { id: 'cache', label: 'cache', value: uses[step][2], max: 256 }
  ]);

  $effect(() => {
    void run;
    return play([() => (step = 1), () => (step = 2), () => (step = 0)], 1200);
  });
</script>

<CapacityList {items} format={bytes} label="Memory by service" />
