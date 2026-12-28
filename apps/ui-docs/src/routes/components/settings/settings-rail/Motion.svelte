<script lang="ts">
  import { SettingsRail } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const groups = [
    {
      label: 'Organization',
      items: [
        { id: 'general', label: 'General', href: '#general' },
        { id: 'members', label: 'Members', href: '#members' }
      ]
    }
  ];
</script>

<div class="w-44">
  <SettingsRail {groups} activeId={turn % 2 ? 'general' : 'members'} />
</div>
