<script lang="ts">
  import { CommandMenu } from '@orchardlabs/ui';
  import { House, Settings, Users } from 'lucide-svelte';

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

<CommandMenu {groups} placeholder="Search pages" />
