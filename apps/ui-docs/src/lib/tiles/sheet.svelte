<script lang="ts">
  import { Button, Skeleton, ToggleRow } from '@orchardlabs/ui';
</script>

<div class="flex h-40 w-full max-w-72 justify-end rounded-panel border border-edge bg-app p-2">
  <div
    class="flex w-44 flex-col gap-3 rounded-card border border-edge bg-raised p-3 shadow-[var(--shadow-floating)]"
  >
    <p class="text-headline text-fg">Edit service</p>
    <ToggleRow checked label="Sleep" />
    <Skeleton width="70%" height="0.625rem" />
    <div class="mt-auto flex justify-end">
      <Button size="sm" variant="primary">Save service</Button>
    </div>
  </div>
</div>
