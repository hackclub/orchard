<script lang="ts">
  import { Button, SetupCard } from '@orchardlabs/ui';
  import Stage from '../Stage.svelte';
</script>

<Stage width={480} height={268}
  ><div class="grid grid-cols-[minmax(0,1fr)] justify-items-center p-8">
    <SetupCard total={3} index={1}
      ><div class="grid gap-4">
        <p class="text-title-3">Name your organization</p>
        <Button variant="primary">Continue</Button>
      </div></SetupCard
    >
  </div></Stage
>
