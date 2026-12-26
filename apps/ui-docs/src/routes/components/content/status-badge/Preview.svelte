<script lang="ts">
  import { StatusBadge, resourceStatus } from '@orchardlabs/ui';
</script>

<div class="flex flex-wrap justify-center gap-2">
  <StatusBadge meta={resourceStatus('running')} />
  <StatusBadge meta={resourceStatus('running', 'building')} />
  <StatusBadge meta={resourceStatus('failed')} />
</div>
