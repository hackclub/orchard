<script lang="ts">
  import { Button, CommandPalette } from '@orchardlabs/ui';
  import { House, Search, Settings, Users } from 'lucide-svelte';

  let open = $state(false);
  let visited = $state('');
</script>

<div class="relative">
  <Button icon={Search} onclick={() => (open = true)}>Open palette</Button>
  <p
    class="absolute inset-x-0 top-full mt-3 text-center text-callout whitespace-nowrap text-muted"
    aria-live="polite"
  >
    {visited}
  </p>
</div>

<CommandPalette
  bind:open
  shortcut={null}
  groups={[
    {
      label: 'Go to',
      items: [
        { id: 'Home', label: 'Home', icon: House, shortcut: ['g', 'h'] },
        { id: 'Members', label: 'Members', icon: Users, shortcut: ['g', 'm'] },
        { id: 'Settings', label: 'Settings', icon: Settings }
      ]
    }
  ]}
  oncommand={(id) => (visited = `Opened ${id}`)}
/>
