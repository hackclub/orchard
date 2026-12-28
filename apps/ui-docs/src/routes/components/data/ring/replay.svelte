<script lang="ts">
  import { Ring } from '@orchardlabs/ui';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  let memory = $state(3.1);
  const storage = $derived(Math.min(50, Math.round(memory * 14.8)));

  $effect(() => {
    void run;
    return play([() => (memory = 0.4), () => (memory = 6.2), () => (memory = 3.1)]);
  });
</script>

<div class="flex flex-wrap justify-center gap-8">
  <Ring value={memory} max={8} label="Memory" detail="{memory} of 8 GB" />
  <Ring value={storage} max={50} tone="auto" label="Storage" detail="{storage} of 50 GB" />
</div>
