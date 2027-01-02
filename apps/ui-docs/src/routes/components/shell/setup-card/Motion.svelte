<script lang="ts">
  import { Button, SetupCard } from '@orchardlabs/ui';
  import Stage from '../Stage.svelte';

  let { turn }: { turn: number } = $props();

  const STEPS = ['Connect GitHub', 'Name your organization', 'Invite your team'];
  const index = $derived((turn + 1) % STEPS.length);
</script>

<Stage width={480} height={252}
  ><div class="grid grid-cols-[minmax(0,1fr)] justify-items-center p-8">
    {#key index}
      <SetupCard total={3} {index}
        ><div class="grid gap-4">
          <p class="text-title-3">{STEPS[index]}</p>
          <Button variant="primary">Continue</Button>
        </div></SetupCard
      >
    {/key}
  </div></Stage
>
