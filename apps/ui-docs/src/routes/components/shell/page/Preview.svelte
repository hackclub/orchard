<script lang="ts">
  import { Button, Page } from '@orchardlabs/ui';
  import Stage from '../Stage.svelte';
</script>

<Stage width={620} height={286} tall={328}
  ><Page title="Projects" description="Everything North Pier runs."
    >{#snippet actions()}<Button variant="primary">New project</Button>{/snippet}
    <div class="grid grid-cols-2 gap-4">
      {#each [1, 2] as n (n)}<div
          class="h-32 rounded-card border border-edge bg-surface"
        ></div>{/each}
    </div></Page
  ></Stage
>
