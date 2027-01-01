<script lang="ts">
  import {
    Card,
    Input,
    PageHeader,
    SettingRow,
    SettingsList,
    SettingsRail,
    SettingsShell,
    lift
  } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'groups', type: 'SettingsRailGroup[]', description: 'Sections for the rail.' },
    { name: 'activeId', type: 'string', description: 'Id of the open section.' },
    { name: 'label', type: 'string', description: 'Name of the rail for screen readers.' },
    {
      name: 'onselect',
      type: '(id: string) => boolean | void',
      description: 'Switches section without leaving the page. Return false to follow the link.'
    },
    { name: 'header', type: 'Snippet', description: 'Who or what the settings belong to.' },
    { name: 'children', type: 'Snippet', description: 'The open section.' },
    { name: 'trail', type: 'Snippet', description: 'Breadcrumbs above the header.' },
    { name: 'footer', type: 'Snippet', description: 'Small print under the section.' }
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
</script>

<ComponentDoc
  title="Settings shell"
  {props}
  guide={['Keep one section open at a time.', 'Nest a second rail inside a section.']}
>
  <StateGrid columns={1}>
    <State align="fill" label="Default"
      ><div
        data-stage
        class="overflow-clip rounded-card shadow-(--elev-1) max-sm:[--page-gutter:var(--space-6)]"
      >
        <SettingsShell {groups} activeId="general" label="Organization settings"
          >{#snippet header()}<PageHeader
              title="Storefront"
              description="4 members"
            />{/snippet}<Card title="Name"
            ><SettingsList label="Name"
              ><SettingRow label="Organization name" for="shell-name" wide
                ><Input id="shell-name" value="Storefront" /></SettingRow
              ></SettingsList
            ></Card
          ></SettingsShell
        >
      </div></State
    >
    <State align="fill" label="Long page, with trail and footer"
      ><div
        data-stage
        class="overflow-clip rounded-card shadow-(--elev-1) max-sm:[--page-gutter:var(--space-6)]"
      >
        <SettingsShell {groups} activeId="members" label="Member settings"
          >{#snippet trail()}<a
              {@attach lift('text')}
              class="justify-self-start rounded-control text-callout text-muted"
              href="#home">Home</a
            >{/snippet}{#snippet header()}<PageHeader
              title="The storefront and checkout engineering organization"
            />{/snippet}{#each ['Members', 'Invites', 'Roles'] as title (title)}<Card {title}
              ><p class="text-body text-muted">Kara Lin and 3 others</p></Card
            >{/each}{#snippet footer()}Version 1.97.0{/snippet}</SettingsShell
        >
      </div></State
    >
  </StateGrid>

  {#snippet good()}<div
      data-stage
      class="w-full overflow-clip rounded-card shadow-(--elev-1) [--page-gutter:var(--space-5)]"
    >
      <SettingsShell groups={groups.slice(0, 1)} activeId="general" label="One rail"
        >{#snippet header()}<PageHeader title="Storefront" />{/snippet}<Card
          title="Name"
        /></SettingsShell
      >
    </div>{/snippet}
  {#snippet bad()}<div
      data-stage
      class="w-full overflow-clip rounded-card shadow-(--elev-1) [--page-gutter:var(--space-5)]"
    >
      <SettingsShell groups={groups.slice(0, 1)} activeId="general" label="Outer rail"
        >{#snippet header()}<PageHeader title="Storefront" />{/snippet}<SettingsRail
          groups={groups.slice(1)}
          activeId="audit"
          label="Inner rail"
        /></SettingsShell
      >
    </div>{/snippet}
</ComponentDoc>
