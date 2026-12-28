<script lang="ts">
  import { CommandMenu } from '@orchardlabs/ui';
  import { House, Settings, Users } from 'lucide-svelte';

  let { turn }: { turn: number } = $props();

  const loading = $derived(turn % 2 === 1);
  const groups = [
    {
      label: 'Go to',
      items: [
        { id: 'home', label: 'Home', icon: House, shortcut: ['G', 'H'] },
        { id: 'members', label: 'Members', icon: Users, shortcut: ['G', 'M'] },
        { id: 'settings', label: 'Settings', icon: Settings }
      ]
    }
  ];
</script>

<CommandMenu groups={loading ? [] : groups} {loading} placeholder="Search pages" />
