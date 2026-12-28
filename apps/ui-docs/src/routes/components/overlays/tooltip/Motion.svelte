<script lang="ts">
  import { Button, Tooltip } from '@orchardlabs/ui';
  import { GitBranch } from 'lucide-svelte';

  let { turn }: { turn: number } = $props();

  let pinned = $state(true);

  $effect(() => {
    if (!turn) return;
    pinned = false;
    const timer = setTimeout(() => (pinned = true), 500);
    return () => clearTimeout(timer);
  });
</script>

<div class="flex pb-8">
  <Tooltip text="Switch branch" shortcut="mod+b" placement="bottom-start" {pinned}>
    <Button icon={GitBranch}>main</Button>
  </Tooltip>
</div>
