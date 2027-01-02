<script lang="ts">
  import { Button, Card, List, ListRow, Section } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'title', type: 'string', description: 'Heading, and the name of the section.' },
    {
      name: 'level',
      type: '2 | 3 | 4',
      default: '2',
      description: 'Heading level, to match the outline of the page.'
    },
    { name: 'count', type: 'number', description: 'How many things are below.' },
    { name: 'detail', type: 'string', description: 'One faint fact at the end of the title row.' },
    { name: 'actions', type: 'Snippet', description: 'Small buttons at the end of the title row.' },
    { name: 'children', type: 'Snippet', description: 'Content, 12 under the title.' },
    { name: 'class', type: 'string', description: 'Extra classes on the section.' }
  ];
</script>

<ComponentDoc
  title="Section"
  {props}
  guide={['Group a list or a table under a title.', 'Wrap a list in a card to give it a title.']}
>
  <StateGrid columns={2}>
    <State label="Title" align="fill">
      <Section level={3} title="Domains">
        <List label="Domains"><ListRow title="shop.example.com" trailing="Primary" /></List>
      </Section>
    </State>
    <State label="Count and detail" align="fill">
      <Section level={3} title="Pods" count={3} detail="2 ready">
        <List label="Pods"><ListRow title="web-7d9f" trailing="Running" /></List>
      </Section>
    </State>
    <State label="Actions" align="fill">
      <Section level={3} title="Variables" count={12}>
        {#snippet actions()}<Button size="sm">Add variable</Button>{/snippet}
        <List label="Variables"><ListRow title="DATABASE_URL" trailing="Secret" /></List>
      </Section>
    </State>
    <State label="Detail and actions" align="fill">
      <Section level={3} title="Restore points" count={14} detail="Kept for 30 days">
        {#snippet actions()}<Button size="sm">Back up now</Button>{/snippet}
        <List label="Restore points"><ListRow title="Today at 02:00" trailing="1.2 GB" /></List>
      </Section>
    </State>
    <State label="Nothing inside" align="fill">
      <Section level={3} title="Invitations" count={0}>
        <Card>No one is invited.</Card>
      </Section>
    </State>
    <State label="Long text" align="fill">
      <Section
        level={3}
        title="Variables shared by every app in the production and preview environments"
        count={128}
      >
        {#snippet actions()}<Button size="sm">Add variable</Button>{/snippet}
        <List label="Shared variables"><ListRow title="REGION" trailing="eu-west" /></List>
      </Section>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <Section level={3} title="Domains" count={2}>
        <List label="Domains">
          <ListRow title="shop.example.com" />
          <ListRow title="www.shop.example.com" />
        </List>
      </Section>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <Card title="Domains">
        <List label="Domains">
          <ListRow title="shop.example.com" />
          <ListRow title="www.shop.example.com" />
        </List>
      </Card>
    </div>
  {/snippet}
</ComponentDoc>
