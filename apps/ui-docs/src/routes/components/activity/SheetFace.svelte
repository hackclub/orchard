<script lang="ts">
  import { Button, IconButton, Metric, StatusDot, type IslandTone } from '@orchardlabs/ui';
  import { X } from 'lucide-svelte';
  import { META } from './pill';

  let {
    name = 'web-1',
    tone = 'ok',
    onclose = () => {}
  }: { name?: string; tone?: IslandTone; onclose?: () => void } = $props();
</script>

<div class="flex h-full flex-col gap-4">
  <div class="flex items-center gap-2.5">
    <StatusDot meta={META[tone]} size={8} />
    <span class="min-w-0 truncate text-body font-medium text-fg">{name}</span>
    <span class="ml-auto shrink-0 text-caption text-muted">{META[tone].label}</span>
    <IconButton size="sm" icon={X} label="Close {name}" onclick={onclose} />
  </div>
  <div class="grid grid-cols-2 gap-4">
    <Metric label="Memory" value="318" unit="MB" />
    <Metric label="Restarts" value={tone === 'bad' ? '6' : '0'} />
  </div>
  <div class="mt-auto"><Button size="sm">View logs</Button></div>
</div>
