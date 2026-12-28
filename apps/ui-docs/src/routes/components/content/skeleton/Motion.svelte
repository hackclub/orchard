<script lang="ts">
  import { Avatar, Skeleton } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const loaded = $derived(turn % 2 === 1);
</script>

<div class="flex h-10 w-full max-w-xs items-center gap-3" aria-busy={!loaded}>
  {#if loaded}
    <Avatar user={{ name: 'Ada Lovelace' }} size={40} alt="" />
    <div class="grid min-w-0 flex-1 gap-1 text-callout">
      <span class="text-fg">Ada Lovelace</span>
      <span class="text-muted">ada@example.com</span>
    </div>
  {:else}
    <Skeleton width="2.5rem" height="2.5rem" rounded="50%" class="shrink-0" />
    <div class="min-w-0 flex-1">
      <Skeleton width="45%" />
      <Skeleton width="80%" />
    </div>
  {/if}
</div>
