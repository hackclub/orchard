<script lang="ts">
  import { AsciiVine, Button } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'seed', type: 'number', description: 'Picks which vine grows.' },
    {
      name: 'band',
      type: '[number, number]',
      description: 'How far across it grows, from 0 to 1.'
    },
    { name: 'bloom', type: 'boolean', default: 'false', description: 'Opens the flowers.' },
    { name: 'class', type: 'string', description: 'Extra classes.' }
  ];

  let bloom = $state(true);
</script>

<ComponentDoc
  title="Ascii vine"
  {props}
  guide={['Keep it on sign in and welcome pages.', 'Grow it behind text people read.']}
>
  <StateGrid columns={2}>
    <State label="Growing" align="fill">
      <div class="relative h-64 overflow-hidden rounded-widget bg-app"><AsciiVine /></div>
    </State>
    <State label="In bloom" align="fill">
      <div class="grid gap-3">
        <div class="relative h-64 overflow-hidden rounded-widget bg-app"><AsciiVine {bloom} /></div>
        <div>
          <Button size="sm" onclick={() => (bloom = !bloom)}
            >{bloom ? 'Close flowers' : 'Open flowers'}</Button
          >
        </div>
      </div>
    </State>
    <State label="Another seed" align="fill">
      <div class="relative h-64 overflow-hidden rounded-widget bg-app"><AsciiVine seed={7} /></div>
    </State>
    <State label="Narrow band" align="fill">
      <div class="relative h-64 overflow-hidden rounded-widget bg-app">
        <AsciiVine band={[0.7, 0.95]} />
      </div>
    </State>
  </StateGrid>

  {#snippet good()}<div class="relative h-40 w-full overflow-hidden rounded-widget bg-app">
      <AsciiVine band={[0.6, 0.95]} />
      <p class="relative p-4 text-headline">Welcome</p>
    </div>{/snippet}
  {#snippet bad()}<div class="relative h-40 w-full overflow-hidden rounded-widget bg-app">
      <AsciiVine band={[0, 1]} />
      <p class="relative p-4 text-body">
        Backups run every night at 02:00 and stay for thirty days.
      </p>
    </div>{/snippet}
</ComponentDoc>
