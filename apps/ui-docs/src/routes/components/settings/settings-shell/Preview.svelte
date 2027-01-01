<script lang="ts">
  import {
    Card,
    PageHeader,
    SettingRow,
    SettingsList,
    SettingsShell,
    Stepper
  } from '@orchardlabs/ui';

  const groups = [
    {
      label: 'Organization',
      items: [
        { id: 'general', label: 'General', href: '#general' },
        { id: 'members', label: 'Members', href: '#members' }
      ]
    },
    {
      label: 'Security',
      items: [
        { id: 'sign-in', label: 'Sign-in', href: '#sign-in' },
        { id: 'audit', label: 'Audit log', href: '#audit' }
      ]
    }
  ];
</script>

<div
  data-stage
  class="w-full overflow-clip rounded-card shadow-(--elev-1) max-sm:[--page-gutter:var(--space-6)]"
>
  <SettingsShell {groups} activeId="general" label="Settings">
    {#snippet header()}<PageHeader title="Storefront" description="4 members" />{/snippet}
    <Card title="Scaling">
      <SettingsList label="Scaling">
        <SettingRow label="Replicas"><Stepper label="Replicas" value={2} /></SettingRow>
      </SettingsList>
    </Card>
  </SettingsShell>
</div>
