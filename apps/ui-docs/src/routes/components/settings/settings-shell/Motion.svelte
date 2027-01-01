<script lang="ts">
  import {
    Card,
    PageHeader,
    SettingRow,
    SettingsList,
    SettingsShell,
    Stepper
  } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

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
  const members = $derived(turn % 2 === 1);
</script>

<div
  data-stage
  class="w-full overflow-clip rounded-card shadow-(--elev-1) max-sm:[--page-gutter:var(--space-6)]"
>
  <SettingsShell {groups} activeId={members ? 'members' : 'general'} label="Settings">
    {#snippet header()}<PageHeader title="Storefront" description="4 members" />{/snippet}
    <Card title={members ? 'Invites' : 'Scaling'}>
      <SettingsList label={members ? 'Invites' : 'Scaling'}>
        {#if members}
          <SettingRow label="Pending"><span class="text-body text-muted">2</span></SettingRow>
        {:else}
          <SettingRow label="Replicas"><Stepper label="Replicas" value={2} /></SettingRow>
        {/if}
      </SettingsList>
    </Card>
  </SettingsShell>
</div>
