<script lang="ts">
  import { Card, List, ListRow, PageHeader, PageLayout, Section } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'width',
      type: "'grid' | 'form'",
      default: "'grid'",
      description: 'The grid stops at 1552. A form or running text stops at 768.'
    },
    {
      name: 'density',
      type: "'comfortable' | 'compact'",
      default: "'comfortable'",
      description: 'Overrides the density of the app for this screen. Compact lowers rows.'
    },
    {
      name: 'flush',
      type: 'boolean',
      default: 'false',
      description: 'Leaves out the gutter when the parent already has one.'
    },
    { name: 'header', type: 'Snippet', description: 'Title row and tabs, 20 above the content.' },
    { name: 'children', type: 'Snippet', description: 'Groups, 20 apart.' },
    { name: 'class', type: 'string', description: 'Extra classes on the column.' }
  ];
</script>

<ComponentDoc
  title="Page layout"
  {props}
  guide={['Start every app screen with it.', 'Set a width or a gutter per screen.']}
>
  <StateGrid columns={1}>
    <State label="Grid" align="fill">
      <PageLayout flush>
        {#snippet header()}<PageHeader title="Jobs" />{/snippet}
        <List label="Jobs">
          <ListRow title="weekly-digest" subtitle="Every Monday at 09:00" trailing="2d ago" />
          <ListRow title="backup" subtitle="Every day at 02:00" trailing="7h ago" />
        </List>
      </PageLayout>
    </State>
    <State label="Gutters" align="fill">
      <div data-testid="gutters">
        <PageLayout>
          {#snippet header()}<PageHeader title="Usage" />{/snippet}
          <Card title="CPU">0.4 of 2 cores</Card>
          <Card title="Memory">3.1 of 4 GB</Card>
        </PageLayout>
      </div>
    </State>
    <State label="Form" align="fill">
      <PageLayout flush width="form">
        {#snippet header()}<PageHeader title="New project" />{/snippet}
        <Card title="Name">The name shows in the sidebar.</Card>
      </PageLayout>
    </State>
    <State label="No header" align="fill">
      <PageLayout flush>
        <Card title="CPU">0.4 of 2 cores</Card>
        <Card title="Memory">3.1 of 4 GB</Card>
      </PageLayout>
    </State>
    <State label="Compact" align="fill">
      <PageLayout flush density="compact">
        <Section title="Domains" count={2}>
          <List label="Domains">
            <ListRow title="shop.example.com" trailing="Primary" />
            <ListRow title="www.shop.example.com" trailing="Redirects" />
          </List>
        </Section>
      </PageLayout>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <PageLayout flush>
        {#snippet header()}<PageHeader title="Usage" />{/snippet}
        <Card title="CPU">One left edge for the title and the card.</Card>
      </PageLayout>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full pl-10">
      <PageLayout flush>
        {#snippet header()}<PageHeader title="Usage" />{/snippet}
        <Card title="CPU">A second left edge.</Card>
      </PageLayout>
    </div>
  {/snippet}
</ComponentDoc>
