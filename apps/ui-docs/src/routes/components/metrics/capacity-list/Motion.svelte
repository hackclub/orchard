<script lang="ts">
  import { CapacityList } from '@orchardlabs/ui';
  import { Steps } from '$lib/steps.svelte';
  import { bytes } from '../samples';

  const steps = new Steps([1, 2, 0]);

  export const replay = steps.replay;

  const frames = [
    [412, 430, 247],
    [780, 205, 128],
    [1002, 338, 219]
  ];
  const items = $derived([
    { id: 'web', label: 'web', value: frames[steps.at][0], max: 1024 },
    { id: 'worker', label: 'worker', value: frames[steps.at][1], max: 512 },
    { id: 'cache', label: 'cache', value: frames[steps.at][2], max: 256 }
  ]);
</script>

<CapacityList {items} format={bytes} label="Memory by service" marker={0.8} />
