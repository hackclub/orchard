<script lang="ts">
  import { SettingsRail } from '@orchardlabs/ui';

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

<div class="w-44"><SettingsRail {groups} activeId="members" /></div>
