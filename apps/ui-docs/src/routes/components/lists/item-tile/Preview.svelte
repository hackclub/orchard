<script lang="ts">
  import { resourceStatus, ItemTile } from '@orchardlabs/ui';
  import { Box, Database, Timer } from 'lucide-svelte';
</script>

<div class="flex items-center gap-4">
  <ItemTile icon={Box} status={resourceStatus('running')} />
  <ItemTile icon={Database} status={resourceStatus('restoring')} />
  <ItemTile icon={Timer} status={resourceStatus('failed')} />
</div>
