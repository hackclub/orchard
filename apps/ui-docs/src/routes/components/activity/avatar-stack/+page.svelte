<script lang="ts">
  import { AvatarStack, Button } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { people } from '../demo';

  let count = $state(3);
  const crowd = Array.from({ length: 132 }, (_, i) => people[i % people.length]);

  const props = [
    {
      name: 'people',
      type: '{ user?, seed?, name? }[]',
      description: 'Who to show, most relevant first.'
    },
    { name: 'size', type: 'number', default: '24', description: 'Avatar size in pixels.' },
    {
      name: 'max',
      type: 'number',
      default: '4',
      description: 'How many places to fill. The last one counts the rest.'
    },
    {
      name: 'label',
      type: 'string',
      default: '"3 people"',
      description: 'Name read out for the group.'
    },
    {
      name: 'avatar',
      type: 'Snippet<[person, size]>',
      description: 'Draws your own avatar for each person.'
    }
  ];
</script>

<ComponentDoc
  title="Avatar stack"
  truncates
  {props}
  guide={['Show who is involved at a glance.', 'Use it where people need to be told apart.']}
>
  <StateGrid>
    <State label="One person"><AvatarStack people={people.slice(0, 1)} /></State>
    <State label="Up to the limit"><AvatarStack people={people.slice(0, 4)} /></State>
    <State label="Over the limit"><AvatarStack {people} /></State>
    <State label="Limit of 6"><AvatarStack {people} max={6} /></State>
    <State label="Many people"><AvatarStack people={crowd} /></State>
    {#each [20, 32, 40] as size (size)}
      <State label="{size} pixels"><AvatarStack {people} {size} /></State>
    {/each}
    <State label="Your own avatar">
      <AvatarStack people={people.slice(0, 3)} size={28}>
        {#snippet avatar(person)}
          <span
            class="grid size-full place-items-center rounded-full bg-active text-caption text-fg"
            >{person.name?.[0]}</span
          >
        {/snippet}
      </AvatarStack>
    </State>
    <State label="Live">
      <div class="flex items-center gap-4">
        <Button size="sm" onclick={() => (count = (count % people.length) + 1)}>Add person</Button>
        <AvatarStack people={people.slice(0, count)} />
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="flex items-center gap-3">
      <AvatarStack {people} /><span class="text-body text-fg">7 members</span>
    </div>
  {/snippet}
  {#snippet bad()}<AvatarStack {people} size={16} max={7} />{/snippet}
</ComponentDoc>
