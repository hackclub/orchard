<script lang="ts">
  import { Button, Tooltip } from '@orchardlabs/ui';
  import { GitBranch } from 'lucide-svelte';
</script>

<div class="flex pb-8">
  <Tooltip text="Switch branch" shortcut="mod+b" placement="bottom-start" pinned>
    <Button icon={GitBranch}>main</Button>
  </Tooltip>
</div>
