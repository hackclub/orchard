<script lang="ts">
  import { Button, Card, ItemTile, List, ListRow, SectionTitle } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Globe, HardDrive, MapPin } from 'lucide-svelte';

  const props = [
    {
      name: 'inset',
      type: 'boolean',
      default: 'true',
      description: 'Draws the card around the rows. Turn it off inside another card.'
    },
    { name: 'label', type: 'string', description: 'Names the list for screen readers.' },
    { name: 'children', type: 'Snippet', description: 'ListRow or ItemRow.' },
    { name: 'class', type: 'string', description: 'Extra classes on the list.' }
  ];

  const people = [
    { name: 'Marlowe Reyes', role: 'Owner' },
    { name: 'Ines Okafor', role: 'Admin' },
    { name: 'Theodora Papadimitriou-Vandenberghe', role: 'Member' }
  ];

  const facts = [
    { name: 'Region', value: 'Frankfurt', icon: MapPin },
    { name: 'Domains', value: '2', icon: Globe },
    { name: 'Storage', value: '4.2 GB', icon: HardDrive }
  ];

  let next = $state(4);
  let hooks = $state([
    { id: 1, name: 'Deploys to #releases' },
    { id: 2, name: 'Failed builds to #on-call' },
    { id: 3, name: 'Database backups to #storage' }
  ]);
</script>

<ComponentDoc
  title="List"
  {props}
  guide={['Turn inset off when the list is in a card.', 'Draw a card inside a card.']}
>
  <StateGrid columns={2}>
    <State label="Inset" align="fill">
      <List label="People">
        {#each people as person (person.name)}
          <ListRow title={person.name} trailing={person.role} href="#people" />
        {/each}
      </List>
    </State>
    <State label="Inside a card" align="fill">
      <Card flush title="People">
        <List inset={false} label="People">
          {#each people as person (person.name)}
            <ListRow title={person.name} trailing={person.role} href="#people" />
          {/each}
        </List>
      </Card>
    </State>
    <State label="Rows added and removed" align="fill">
      <div class="grid gap-3">
        <List label="Notifications">
          {#each hooks as hook (hook.id)}
            <ListRow title={hook.name}>
              {#snippet actions()}
                <Button
                  size="sm"
                  variant="ghost"
                  label="Remove {hook.name}"
                  onclick={() => (hooks = hooks.filter(({ id }) => id !== hook.id))}>Remove</Button
                >
              {/snippet}
            </ListRow>
          {/each}
        </List>
        <div>
          <Button
            size="sm"
            onclick={() => {
              hooks.push({ id: next, name: `Release ${next} to #releases` });
              next += 1;
            }}>Add notification</Button
          >
        </div>
      </div>
    </State>
    <State label="Under a title" align="fill">
      <div class="grid gap-2">
        <SectionTitle level={3} title="Domains" count={2} />
        <List label="Domains by use">
          <ListRow title="shop.example.com" trailing="Production" href="#shop" />
          <ListRow title="preview.shop.example.com" trailing="Preview" href="#preview" />
        </List>
      </div>
    </State>
    <State label="With icons" align="fill">
      <List label="App">
        {#each facts as fact (fact.name)}
          {@const Icon = fact.icon}
          <ListRow title={fact.name} trailing={fact.value} href="#{fact.name}">
            {#snippet leading()}<ItemTile icon={Icon} />{/snippet}
          </ListRow>
        {/each}
      </List>
    </State>
    <State label="One row" align="fill">
      <List label="Domains">
        <ListRow title="shop.example.com" subtitle="Production" href="#shop" />
      </List>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <Card flush title="Domains">
        <List inset={false}><ListRow title="shop.example.com" subtitle="Production" /></List>
      </Card>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <Card title="Domains">
        <List><ListRow title="shop.example.com" subtitle="Production" /></List>
      </Card>
    </div>
  {/snippet}
</ComponentDoc>
