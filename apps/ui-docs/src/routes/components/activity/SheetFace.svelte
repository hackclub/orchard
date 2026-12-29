<script lang="ts">
  import {
    Button,
    IconButton,
    Menu,
    MenuItem,
    MenuSeparator,
    Metric,
    StatusBadge,
    tip,
    type IslandTone
  } from '@orchardlabs/ui';
  import { Copy, Ellipsis, FileText, Minimize2, SquareTerminal, Trash2 } from 'lucide-svelte';
  import { META } from './pill';

  let {
    name = 'web-1',
    tone = 'ok',
    onclose = () => {}
  }: { name?: string; tone?: IslandTone; onclose?: () => void } = $props();

  let acting = $state(false);
</script>

<div class="flex flex-col gap-3" data-resource-card>
  <div class="flex items-center gap-2">
    <span class="min-w-0 truncate text-body font-medium text-fg" {@attach tip(() => name)}
      >{name}</span
    >
    <StatusBadge meta={META[tone]} />
    <span
      class="ml-auto flex shrink-0 gap-1"
      role="presentation"
      onkeydown={(e) => {
        if (!acting || e.key !== 'Escape') return;
        e.stopPropagation();
        acting = false;
      }}
    >
      <Menu bind:open={acting} label="Actions for {name}">
        {#snippet trigger(props)}
          <IconButton {...props} size="sm" icon={Ellipsis} label="Actions for {name}" />
        {/snippet}
        <MenuItem icon={Copy}>Copy name</MenuItem>
        <MenuSeparator />
        <MenuItem icon={Trash2} danger>Delete</MenuItem>
      </Menu>
      <IconButton size="sm" icon={Minimize2} label="Close {name}" onclick={onclose} />
    </span>
  </div>
  <div class="grid grid-cols-[repeat(auto-fill,4rem)] gap-3" data-metrics>
    <Metric size="sm" label="Memory" value="318" unit="MB" />
    <Metric size="sm" label="CPU" value="42" unit="m" />
    <Metric size="sm" label="Restarts" value={tone === 'bad' ? '6' : '0'} />
  </div>
  <div class="grid grid-cols-2 gap-2">
    <Button size="sm" icon={FileText}>View logs</Button>
    <Button size="sm" icon={SquareTerminal}>Open shell</Button>
  </div>
</div>
