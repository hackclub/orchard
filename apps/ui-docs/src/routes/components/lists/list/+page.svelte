<script lang="ts">
  import {
    Button,
    Card,
    ConfirmDialog,
    Input,
    ItemTile,
    List,
    ListRow,
    SectionTitle
  } from '@orchardlabs/ui';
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

  let query = $state('');
  const found = $derived(
    people.filter(({ name }) => name.toLowerCase().includes(query.trim().toLowerCase()))
  );

  let next = $state(4);
  let channel = $state('');
  let hooks = $state([
    { id: 1, name: 'Deploys to #releases' },
    { id: 2, name: 'Failed builds to #on-call' },
    { id: 3, name: 'Database backups to #storage' }
  ]);

  const wait = () => new Promise((done) => setTimeout(done, 400));

  let invites = $state(['ines@example.com', 'theodora@example.com', 'marlowe@example.com']);
  let revoking = $state('');

  async function revoke(email: string) {
    revoking = email;
    await wait();
    invites = invites.filter((invite) => invite !== email);
    revoking = '';
  }

  let domains = $state(['shop.example.com', 'www.shop.example.com', 'old-shop.example.com']);
  let asking = $state('');
  let confirming = $state(false);
  let deleting = $state('');

  async function deleteDomain() {
    deleting = asking;
    await wait();
    domains = domains.filter((domain) => domain !== deleting);
    deleting = '';
  }

  function add(event: SubmitEvent) {
    event.preventDefault();
    hooks.push({ id: next, name: channel.trim() || `Release ${next} to #releases` });
    next += 1;
    channel = '';
  }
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
        <form class="flex items-center gap-2" onsubmit={add}>
          <Input
            class="min-w-0 flex-1"
            label="New notification"
            placeholder="Releases to #releases"
            bind:value={channel}
          />
          <Button type="submit">Add notification</Button>
        </form>
      </div>
    </State>
    <State label="Removed after a request" align="fill">
      <List label="Invitations">
        {#each invites as invite (invite)}
          <ListRow title={invite}>
            {#snippet actions()}
              <Button
                size="sm"
                variant="ghost"
                label="Revoke {invite}"
                loading={revoking === invite}
                onclick={() => revoke(invite)}>Revoke</Button
              >
            {/snippet}
          </ListRow>
        {/each}
      </List>
    </State>
    <State label="Removed after a confirmation" align="fill">
      <List label="Domains to delete">
        {#each domains as domain (domain)}
          <ListRow title={domain}>
            {#snippet actions()}
              <Button
                size="sm"
                variant="ghost"
                label="Delete {domain}"
                loading={deleting === domain}
                onclick={() => {
                  asking = domain;
                  confirming = true;
                }}>Delete</Button
              >
            {/snippet}
          </ListRow>
        {/each}
      </List>
    </State>
    <State label="Filtered as you type" align="fill">
      <div class="grid gap-3">
        <Input type="search" label="Search members" placeholder="Name" bind:value={query} />
        <List label="Members">
          {#each found as person (person.name)}
            <ListRow title={person.name} trailing={person.role} href="#people" />
          {/each}
        </List>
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

<ConfirmDialog bind:open={confirming} title="Delete {asking}?" onconfirm={deleteDomain} />
