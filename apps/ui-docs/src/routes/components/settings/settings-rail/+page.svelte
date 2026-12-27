<script lang="ts">
  import { SettingsRail } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'groups', type: 'SettingsRailGroup[]', description: 'Titled groups of links.' },
    { name: 'activeId', type: 'string', description: 'Id of the open section.' },
    {
      name: 'label',
      type: 'string',
      default: "'Settings sections'",
      description: 'Name for screen readers.'
    },
    {
      name: 'onselect',
      type: '(id: string) => boolean | void',
      description: 'Switches section without leaving the page. Return false to follow the link.'
    }
  ];
  const keys = [
    { keys: ['Tab'], action: 'Moves between sections.' },
    { keys: ['Enter'], action: 'Opens the section.' }
  ];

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
  let picked = $state('general');
  const long = [
    {
      label: 'Developer',
      items: [
        { id: 'keys', label: 'Personal access tokens', href: '#keys' },
        { id: 'apps', label: 'Authorized applications', href: '#apps' }
      ]
    }
  ];
  const clear = [groups[0]];
  const vague = [
    {
      label: 'Configuration',
      items: [
        { id: 'misc', label: 'Misc', href: '#misc' },
        { id: 'iam', label: 'IAM', href: '#iam' }
      ]
    }
  ];
</script>

<ComponentDoc
  title="Settings rail"
  {props}
  {keys}
  guide={['Name sections after what people look for.', 'Name sections after how the app is built.']}
>
  <StateGrid columns={3}>
    <State align="fill" label="Default"
      ><SettingsRail {groups} activeId="members" label="Organization settings" /></State
    >
    <State align="fill" label="One group"
      ><SettingsRail groups={groups.slice(0, 1)} activeId="general" label="Short settings" /></State
    >
    <State align="fill" label="Long names"
      ><SettingsRail groups={long} activeId="keys" label="Developer settings" /></State
    >
    <State align="fill" label="Switches in the page"
      ><SettingsRail
        {groups}
        activeId={picked}
        label="Settings in this page"
        onselect={(id) => void (picked = id)}
      /></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-44">
      <SettingsRail groups={clear} activeId="members" label="Clear names" />
    </div>{/snippet}
  {#snippet bad()}<div class="w-44">
      <SettingsRail groups={vague} activeId="iam" label="Vague names" />
    </div>{/snippet}
</ComponentDoc>
