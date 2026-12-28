<script lang="ts">
  import { Avatar, Button, Skeleton } from '@orchardlabs/ui';

  let loaded = $state(false);
</script>

<div class="grid w-full max-w-xs gap-4" data-testid="skeleton-swap">
  {#if loaded}
    <div class="flex items-center gap-3" data-loaded>
      <Avatar user={{ name: 'Marlowe Reyes' }} size={40} />
      <div class="min-w-0 flex-1">
        <p class="truncate text-body font-medium text-fg">Marlowe Reyes</p>
        <p class="truncate text-body text-muted">marlowe@example.com</p>
      </div>
    </div>
  {:else}
    <div class="flex items-center gap-3" aria-busy="true">
      <Skeleton width="2.5rem" height="2.5rem" rounded="50%" class="shrink-0" />
      <div class="min-w-0 flex-1">
        <Skeleton width="40%" />
        <Skeleton width="70%" />
      </div>
    </div>
  {/if}
  <div>
    <Button size="sm" onclick={() => (loaded = !loaded)}>
      {loaded ? 'Show skeleton' : 'Show content'}
    </Button>
  </div>
</div>
