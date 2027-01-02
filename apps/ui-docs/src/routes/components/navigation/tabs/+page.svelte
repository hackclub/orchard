<script lang="ts">
  import { Tabs } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Activity, Box, FileText, Settings, Terminal } from 'lucide-svelte';

  const sections = [
    { id: 'overview', label: 'Overview', icon: Box },
    { id: 'logs', label: 'Logs', icon: FileText, count: 12 },
    { id: 'observe', label: 'Observe', icon: Activity },
    { id: 'console', label: 'Console', icon: Terminal },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];
  const plain = [
    { id: 'members', label: 'Members', count: 38 },
    { id: 'invites', label: 'Invites', count: 2 },
    { id: 'roles', label: 'Roles' }
  ];
  const ranges = [
    { id: '1h', label: '1 hour' },
    { id: '24h', label: '24 hours' },
    { id: '7d', label: '7 days' },
    { id: '30d', label: '30 days' }
  ];
  const many = [
    'Overview',
    'Deployments',
    'Databases',
    'Environment variables',
    'Domains and certificates',
    'Build history',
    'Scheduled jobs',
    'Persistent volumes',
    'Members and permissions',
    'Webhooks',
    'Audit log',
    'Danger zone'
  ].map((label) => ({ id: label.toLowerCase().replaceAll(' ', '-'), label }));
  const gated = [
    { id: 'general', label: 'General' },
    { id: 'networking', label: 'Networking' },
    { id: 'sso', label: 'Single sign-on', disabled: true, tooltip: 'Only owners can open this' },
    { id: 'billing', label: 'Billing' }
  ];

  let pill = $state('overview');
  let underline = $state('members');
  let toolbar = $state('24h');
  let manyPill = $state('overview');
  let manyLine = $state('persistent-volumes');
  let restricted = $state('general');
  let accent = $state('logs');
  let card = $state('members');
  let manyToolbar = $state('overview');
  let manyAccent = $state('overview');
  let manyCard = $state('overview');
  let lockedPill = $state('general');
  let lockedToolbar = $state('general');
  let single = $state('overview');
  let links = $state('overview');
  const routes = sections.map((item) => ({ ...item, href: `#${item.id}` }));
  const badged = [
    { id: 'all', label: 'All', badge: 'New' },
    { id: 'failed', label: 'Failed', count: 3 },
    { id: 'queued', label: 'Queued' }
  ];
  let badge = $state('all');

  const props = [
    {
      name: 'tabs',
      type: 'TabItem[]',
      description: 'id and label, plus icon, count, badge, href, disabled and tooltip.'
    },
    { name: 'value', type: 'string', description: 'The id of the open tab. Bindable.' },
    {
      name: 'variant',
      type: "'pill' | 'underline' | 'toolbar' | 'accent' | 'card'",
      default: "'pill'",
      description:
        'Pill for a page, underline inside a page, toolbar for a segmented choice, accent for views inside a panel, card for a group that stands alone.'
    },
    {
      name: 'label',
      type: 'string',
      default: "'Sections'",
      description: 'Names the tab list for screen readers.'
    },
    { name: 'icons', type: 'boolean', default: 'true', description: 'Draws each tab icon.' },
    { name: 'onchange', type: '(id) => void', description: 'Runs when a tab is picked.' },
    { name: 'tab', type: 'Snippet<[TabItem, boolean]>', description: 'Draws the inside of a tab.' }
  ];

  const keys = [
    { keys: ['←', '→'], action: 'Moves to the next tab and opens it' },
    { keys: ['Home', 'End'], action: 'Goes to the first or last tab' },
    { keys: ['Tab'], action: 'Leaves the tabs' }
  ];
</script>

<ComponentDoc
  title="Tabs"
  {props}
  guide={['Name each tab with one noun.', 'Use tabs as steps in a task.']}
  {keys}
>
  <StateGrid columns={1}>
    <State label="Pill, with icons and a count">
      <div class="w-full min-w-0">
        <Tabs tabs={sections} bind:value={pill} label="Deployment" />
      </div>
    </State>
    <State label="Underline">
      <div class="w-full min-w-0">
        <Tabs tabs={plain} bind:value={underline} variant="underline" label="People" />
      </div>
    </State>
    <State label="Toolbar, the segmented look">
      <div class="w-full min-w-0">
        <Tabs tabs={ranges} bind:value={toolbar} variant="toolbar" label="Time range" />
      </div>
    </State>
    <State label="Accent, with icons and a count">
      <div class="w-full min-w-0">
        <Tabs tabs={sections} bind:value={accent} variant="accent" label="Workload" />
      </div>
    </State>
    <State label="Card">
      <div class="w-full min-w-0">
        <Tabs tabs={plain} bind:value={card} variant="card" label="Access" />
      </div>
    </State>
    <State label="Toolbar, with a badge and a count">
      <div class="w-full min-w-0">
        <Tabs tabs={badged} bind:value={badge} variant="toolbar" label="Runs" />
      </div>
    </State>
    <State label="Links, without icons">
      <div class="w-full min-w-0">
        <Tabs
          tabs={routes}
          bind:value={links}
          variant="underline"
          icons={false}
          label="Sections as links"
        />
      </div>
    </State>
    <State label="One tab">
      <div class="w-full min-w-0">
        <Tabs tabs={sections.slice(0, 1)} bind:value={single} label="Only section" />
      </div>
    </State>
    <State label="No tabs">
      <div class="w-full min-w-0">
        <Tabs tabs={[]} variant="underline" label="Nothing yet" />
      </div>
    </State>
    <State label="Many tabs, pill">
      <div class="w-full min-w-0">
        <Tabs tabs={many} bind:value={manyPill} label="Project, pill" />
      </div>
    </State>
    <State label="Many tabs, underline, opened part way along">
      <div class="w-full min-w-0">
        <Tabs tabs={many} bind:value={manyLine} variant="underline" label="Project, underline" />
      </div>
    </State>
    <State label="Many tabs, toolbar">
      <div class="w-full min-w-0">
        <Tabs tabs={many} bind:value={manyToolbar} variant="toolbar" label="Project, toolbar" />
      </div>
    </State>
    <State label="Many tabs, accent">
      <div class="w-full min-w-0">
        <Tabs tabs={many} bind:value={manyAccent} variant="accent" label="Project, accent" />
      </div>
    </State>
    <State label="Many tabs, card">
      <div class="w-full min-w-0">
        <Tabs tabs={many} bind:value={manyCard} variant="card" label="Project, card" />
      </div>
    </State>
    <State label="One tab disabled, pill">
      <div class="w-full min-w-0">
        <Tabs tabs={gated} bind:value={lockedPill} label="Locked, pill" />
      </div>
    </State>
    <State label="One tab disabled, toolbar">
      <div class="w-full min-w-0">
        <Tabs tabs={gated} bind:value={lockedToolbar} variant="toolbar" label="Locked, toolbar" />
      </div>
    </State>
    <State label="One tab disabled, with the reason on hover">
      <div class="w-full min-w-0">
        <Tabs tabs={gated} bind:value={restricted} variant="underline" label="Organization" />
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <Tabs
      label="Service"
      value="logs"
      tabs={[
        { id: 'logs', label: 'Logs' },
        { id: 'settings', label: 'Settings' }
      ]}
    />
  {/snippet}
  {#snippet bad()}
    <Tabs
      label="Steps"
      value="one"
      tabs={[
        { id: 'one', label: '1. Choose' },
        { id: 'two', label: '2. Confirm' }
      ]}
    />
  {/snippet}
</ComponentDoc>
