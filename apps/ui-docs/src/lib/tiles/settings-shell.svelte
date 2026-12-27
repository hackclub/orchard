<script lang="ts">
  import { Card, SettingsRail, Stepper } from '@orchardlabs/ui';

  const groups = [
    {
      label: 'Project',
      items: [
        { id: 'general', label: 'General', href: '#general' },
        { id: 'scaling', label: 'Scaling', href: '#scaling' },
        { id: 'domains', label: 'Domains', href: '#domains' }
      ]
    }
  ];
</script>

<div class="grid w-full items-start gap-3" style:grid-template-columns="5.5rem minmax(0, 1fr)">
  <SettingsRail {groups} activeId="scaling" label="Project settings" />
  <Card size="sm" title="Replicas"><Stepper label="Replicas" size="sm" value={2} /></Card>
</div>
