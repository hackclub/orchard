<script lang="ts">
  import { Button, Tooltip } from '@orchardlabs/ui';
  import { GitBranch } from 'lucide-svelte';
</script>

<Tooltip text="Switch branch" shortcut="mod+b">
  <Button icon={GitBranch}>main</Button>
</Tooltip>
