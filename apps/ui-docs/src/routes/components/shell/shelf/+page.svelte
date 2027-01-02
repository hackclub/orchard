<script lang="ts">
  import { Button, Shelf } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { recents, templates } from '../samples';

  const props = [
    { name: 'title', type: 'string', description: 'The heading.' },
    {
      name: 'items',
      type: 'ShelfItem[]',
      description: 'Title, picture, link and status for each card.'
    },
    { name: 'columns', type: 'number', description: 'How many fit across. The rest scroll.' },
    { name: 'seeAllHref', type: 'string', description: 'Adds See all.' },
    {
      name: 'compact',
      type: 'boolean',
      default: 'false',
      description: 'Shorter cards for things people opened before.'
    },
    { name: 'plain', type: 'boolean', default: 'false', description: 'Drops the art.' },
    {
      name: 'autoScroll',
      type: 'boolean',
      default: 'false',
      description: 'Moves along by itself until someone touches it.'
    },
    {
      name: 'onSelect',
      type: '(item) => void',
      description: 'Runs in place of following the link.'
    }
  ];

  let mixed = $state(templates);

  const keys = [{ keys: ['Tab'], action: 'Moves through the cards' }];
</script>

<ComponentDoc
  title="Shelf"
  {props}
  {keys}
  guide={['Name the shelf after what is on it.', 'Put one item on a shelf.']}
>
  <StateGrid columns={1}>
    <State label="Templates" align="fill">
      <Shelf title="Templates" items={templates} columns={3} seeAllHref="#all" />
    </State>
    <State label="Everything fits" align="fill">
      <Shelf title="Analytics" items={templates.slice(0, 3)} columns={3} seeAllHref="#all" />
    </State>
    <State label="Several pages" align="fill">
      <Shelf title="Starters" items={templates} columns={2} seeAllHref="#all" />
    </State>
    <State label="Compact, with status" align="fill">
      <Shelf title="Jump back in" items={recents} columns={3} compact />
    </State>
    <State label="Plain" align="fill">
      <div class="grid min-w-0 gap-3" data-testid="mixed">
        <Shelf title="Databases" items={mixed} columns={4} plain />
        <div>
          <Button size="sm" onclick={() => (mixed = [...mixed.slice(1), mixed[0]])}
            >Move the first to the end</Button
          >
        </div>
      </div>
    </State>
    <State label="Moves by itself" align="fill">
      <Shelf title="New this week" items={templates} columns={2} autoScroll />
    </State>
    <State label="Sized by the cards" align="fill">
      <Shelf title="Picked for you" items={templates} />
    </State>
    <State label="Long text" align="fill">
      <Shelf
        title="Reports"
        columns={2}
        items={[
          {
            id: 'a',
            title: 'customer-invoices-export-with-timezones-production-eu-west-1',
            subtitle: 'The Very Long Named Community Robotics Collective',
            description:
              'Sends every invoice from the last month to the finance team, in the time zone each customer picked.',
            href: '#a'
          },
          templates[0]
        ]}
      />
    </State>
  </StateGrid>

  {#snippet good()}<div class="w-full">
      <Shelf title="Analytics" items={templates.slice(0, 2)} columns={2} />
    </div>{/snippet}
  {#snippet bad()}<div class="w-full">
      <Shelf title="More" items={templates.slice(0, 1)} columns={2} />
    </div>{/snippet}
</ComponentDoc>
