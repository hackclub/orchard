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

  const props = [
    {
      name: 'tabs',
      type: 'TabItem[]',
      description: 'id and label, plus icon, count, badge, href, disabled and tooltip.'
    },
    { name: 'value', type: 'string', description: 'The id of the open tab. Bindable.' },
    {
      name: 'variant',
      type: "'pill' | 'underline' | 'toolbar'",
      default: "'pill'",
      description: 'Pill for a page, underline inside a page, toolbar for a segmented choice.'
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
  description="Switches between views of the same thing."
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
