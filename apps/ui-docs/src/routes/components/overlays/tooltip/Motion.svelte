<script lang="ts">
  import { Button, Tooltip } from '@orchardlabs/ui';
  import { GitBranch } from 'lucide-svelte';

  let { turn }: { turn: number } = $props();

  let stage = $state<HTMLElement>();

  $effect(() => {
    const trigger = stage?.querySelector('.trigger');
    if (!turn || !trigger) return;
    trigger.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    const timer = setTimeout(
      () => trigger.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' })),
      1600
    );
    return () => clearTimeout(timer);
  });
</script>

<div bind:this={stage}>
  <Tooltip text="Switch branch" shortcut="mod+b" delay={0}>
    <Button icon={GitBranch}>main</Button>
  </Tooltip>
</div>
