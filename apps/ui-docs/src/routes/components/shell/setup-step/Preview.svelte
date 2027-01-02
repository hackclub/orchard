<script lang="ts">
  import { Button, SetupCard, SetupStep } from '@orchardlabs/ui';
  import Stage from '../Stage.svelte';
</script>

<Stage width={480} height={362} tall={400}
  ><div class="grid grid-cols-[minmax(0,1fr)] justify-items-center p-8">
    <SetupCard total={4} index={1}>
      <SetupStep title="Connect GitHub" text="Private repositories and rebuilds on push need it.">
        {#snippet actions()}
          <Button variant="primary" size="lg" shape="capsule">Create GitHub App</Button>
          <Button variant="ghost" size="lg" shape="capsule">Skip for now</Button>
        {/snippet}
      </SetupStep>
    </SetupCard>
  </div></Stage
>
