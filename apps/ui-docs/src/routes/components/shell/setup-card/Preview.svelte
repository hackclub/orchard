<script lang="ts">
  import { Button, SetupCard } from '@orchardlabs/ui';
  import Stage from '../Stage.svelte';
</script>

<Stage width={480} height={236}
  ><div class="grid justify-items-center p-6">
    <SetupCard total={3} index={1}
      ><div class="grid gap-4">
        <p class="text-title-3">Name your organization</p>
        <Button variant="primary">Continue</Button>
      </div></SetupCard
    >
  </div></Stage
>
