<script lang="ts">
  import { Alert, Button, SegmentedControl, Skeleton, Swap } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'key',
      type: 'unknown',
      description: 'When it changes, the new content fades in and the height follows.'
    },
    {
      name: 'change',
      type: "'content' | 'layout'",
      default: "'content'",
      description: 'Layout lets the new content rise in, for when the arrangement itself changes.'
    },
    { name: 'children', type: 'Snippet', description: 'What is shown now.' }
  ];

  let loaded = $state(false);
  let view = $state('short');
</script>

<ComponentDoc
  title="Swap"
  {props}
  guide={['Use it when loading turns into content.', 'Wrap a whole page.']}
>
  <StateGrid columns={2}>
    <State label="Loading, then content" align="fill">
      <div class="grid gap-3">
        <Swap key={loaded}
          >{#if loaded}<Alert title="Backups are on">The next one runs at 02:00.</Alert
            >{:else}<Skeleton height="2.5rem" />{/if}</Swap
        >
        <div>
          <Button size="sm" onclick={() => (loaded = !loaded)}
            >{loaded ? 'Load again' : 'Finish loading'}</Button
          >
        </div>
      </div>
    </State>
    <State label="Different heights" align="fill">
      <div class="grid gap-3">
        <SegmentedControl
          label="View"
          bind:value={view}
          options={[
            { value: 'short', label: 'Short' },
            { value: 'tall', label: 'Tall' }
          ]}
        /><Swap key={view}
          ><ul class="grid gap-2 text-body">
            {#each view === 'short' ? ['web'] : ['web', 'api', 'mail-worker', 'orders-primary'] as name (name)}<li
              >
                {name}
              </li>{/each}
          </ul></Swap
        >
      </div>
    </State>
  </StateGrid>

  {#snippet good()}<div class="w-full"><Skeleton height="2.5rem" /></div>{/snippet}
  {#snippet bad()}<div class="grid w-full gap-2">
      <Skeleton width="40%" height="1.25rem" /><Skeleton height="4rem" /><Skeleton height="4rem" />
    </div>{/snippet}
</ComponentDoc>
