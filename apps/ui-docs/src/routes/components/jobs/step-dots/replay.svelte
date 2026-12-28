<script lang="ts">
  import { StepDots } from '@orchardlabs/ui';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  const names = ['render', 'send', 'notify'];
  let at = $state(1);
  const steps = $derived(
    names.map((name, i) => ({
      name,
      status:
        i < at ? ('succeeded' as const) : i === at ? ('running' as const) : ('pending' as const)
    }))
  );

  $effect(() => {
    void run;
    return play([() => (at = 0), () => (at = 1), () => (at = 2), () => (at = 3), () => (at = 1)]);
  });
</script>

<StepDots {steps} />
