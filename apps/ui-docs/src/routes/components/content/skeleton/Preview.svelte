<script lang="ts">
  import { Skeleton } from '@orchardlabs/ui';
</script>

<div class="flex w-full max-w-xs items-center gap-3" aria-busy="true">
  <Skeleton width="2.5rem" height="2.5rem" rounded="50%" class="shrink-0" />
  <div class="min-w-0 flex-1">
    <Skeleton width="45%" />
    <Skeleton width="80%" />
  </div>
</div>
