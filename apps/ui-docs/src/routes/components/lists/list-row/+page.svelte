<script lang="ts">
  import { Badge, Button, Switch, List, ListRow } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { KeyRound, Webhook } from 'lucide-svelte';
  import { show } from '../../forms/pseudo';
  import { hovered } from '../hovered';

  const props = [
    { name: 'title', type: 'string', description: 'One line. It also names the link or button.' },
    { name: 'subtitle', type: 'string | Snippet', description: 'Second line.' },
    { name: 'href', type: 'string', description: 'Makes the row a link.' },
    {
      name: 'onclick',
      type: '(e: MouseEvent) => void',
      description:
        'Makes the row a button. Its text can still be selected, and selecting does not press it.'
    },
    { name: 'leading', type: 'Snippet', description: 'Icon, avatar or tile before the text.' },
    { name: 'titleSuffix', type: 'Snippet', description: 'Badge or state after the title.' },
    {
      name: 'trailing',
      type: 'string | Snippet',
      description: 'Fact at the end. Actions take its place on hover.'
    },
    {
      name: 'actions',
      type: 'Snippet',
      description: 'Buttons shown on hover and focus, and always on touch screens.'
    },
    {
      name: 'pinned',
      type: 'boolean',
      default: 'false',
      description: 'Keeps the actions in view beside the trailing fact.'
    },
    {
      name: 'selected',
      type: 'boolean',
      default: 'false',
      description: 'Marks the row that is open.'
    },
    {
      name: 'flush',
      type: 'boolean',
      default: 'false',
      description: 'Lines the text up with the edge of the page instead of a card.'
    },
    {
      name: 'presence',
      type: 'boolean',
      default: 'false',
      description: 'Opens and closes its space outside a List. Inside one, rows always do.'
    }
  ];

  const keys = [
    { keys: ['Tab'], action: 'Moves to the row, then to its actions' },
    { keys: ['Enter'], action: 'Opens the row' }
  ];

  let open = $state('Production token');
  let notify = $state(true);
</script>

<ComponentDoc
  title="List row"
  {props}
  {keys}
  guide={['Put one short fact at the end.', 'Fill the end with buttons that are always in view.']}
>
  <StateGrid columns={2}>
    <State label="Link" align="fill">
      <List><ListRow title="Deploy hook" subtitle="Called 12 times today" href="#hook" /></List>
    </State>
    <State label="Hover" align="fill">
      <div {@attach hovered('[data-row-face]')}>
        <List><ListRow title="Deploy hook" subtitle="Called 12 times today" href="#hook" /></List>
      </div>
    </State>
    <State label="Focus" align="fill">
      <div inert {@attach show('focus', '.hit')}>
        <List><ListRow title="Deploy hook" subtitle="Called 12 times today" href="#hook" /></List>
      </div>
    </State>
    <State label="Not clickable" align="fill">
      <List><ListRow title="Region" trailing="Frankfurt" /></List>
    </State>
    <State label="Selected, with selectable text" align="fill">
      <List label="Tokens">
        {#each ['Production token', 'Preview token', 'CI token'] as name (name)}
          <ListRow
            title={name}
            subtitle="orch_{name.slice(0, 2).toLowerCase()}…9f2c"
            selected={open === name}
            onclick={() => (open = name)}
          >
            {#snippet leading()}
              <KeyRound size={16} class="text-muted" aria-hidden="true" />
            {/snippet}
          </ListRow>
        {/each}
      </List>
    </State>
    <State label="Actions" align="fill">
      <List label="Webhooks">
        {#each ['Releases', 'Failed builds'] as name, i (name)}
          <ListRow title={name} trailing="{i + 2}h ago" href="#{name}" pinned={i === 0}>
            {#snippet leading()}
              <Webhook size={16} class="text-muted" aria-hidden="true" />
            {/snippet}
            {#snippet titleSuffix()}{#if i === 0}<Badge tone="info">Pinned</Badge>{/if}{/snippet}
            {#snippet actions()}
              <Button size="sm" variant="ghost" label="Edit {name}">Edit</Button>
            {/snippet}
          </ListRow>
        {/each}
      </List>
    </State>
    <State label="Long text" align="fill">
      <List>
        <ListRow
          title="Customer invoices export with timezones, weekly and monthly"
          subtitle="Posts to https://hooks.example.com/services/T024BE7LD/B0F6XV9QK/customer-invoices"
          trailing="12 Mar"
          href="#export"
        />
      </List>
    </State>
    <State label="A control at the end" align="fill">
      <List>
        <ListRow title="Email me when a deploy fails">
          {#snippet trailing()}
            <Switch bind:checked={notify} label="Email me when a deploy fails" />
          {/snippet}
        </ListRow>
      </List>
    </State>
    <State label="Flush" align="fill">
      <List inset={false}>
        <ListRow flush title="shop.example.com" trailing="Production" href="#shop" />
        <ListRow flush title="preview.shop.example.com" trailing="Preview" href="#preview" />
      </List>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <List><ListRow title="Deploy hook" trailing="2h ago" href="#hook" /></List>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <List>
        <ListRow title="Deploy hook" pinned>
          {#snippet actions()}
            <Button size="sm">Edit</Button>
            <Button size="sm" variant="danger">Delete</Button>
          {/snippet}
        </ListRow>
      </List>
    </div>
  {/snippet}
</ComponentDoc>
