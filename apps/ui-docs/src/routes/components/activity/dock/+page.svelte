<script lang="ts">
  import { Dock } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Container } from 'lucide-svelte';
  import { cover } from '../../lists/art';
  import { dock } from '../demo';

  const TONES = ['ink', 'blue', 'green', 'amber', 'red', 'accent', 'paper'] as const;
  let busy = $state<string | null>(null);

  function choose(id: string) {
    busy = id;
    setTimeout(() => (busy = null), 1500);
  }

  const props = [
    {
      name: 'items',
      type: 'DockItem[]',
      description: 'Each takes id, label, and optional hint, icon or image, tone, href, badge.'
    },
    { name: 'label', type: 'string', description: 'Name read out for the group.' },
    { name: 'columns', type: 'number', default: '4', description: 'Tiles in a row. 2 on a phone.' },
    {
      name: 'busy',
      type: 'string | null',
      default: 'null',
      description: 'Id of the tile that is working. The rest wait.'
    },
    {
      name: 'wrapHints',
      type: 'boolean',
      default: 'false',
      description: 'Lets hints take a second line.'
    },
    {
      name: 'onselect',
      type: '(item) => void',
      description: 'Runs when a tile is chosen. Opening a link in a new tab still works.'
    }
  ];
</script>

<ComponentDoc
  title="Dock"
  truncates
  {props}
  guide={['Offer the few ways to start.', 'Fill it with everything there is.']}
>
  <StateGrid columns={1}>
    <State label="Live, choose a tile" align="fill">
      <Dock label="Start something new" items={dock} {busy} onselect={(item) => choose(item.id)} />
    </State>
    <State label="One is working" align="fill">
      <Dock label="Start something new, working" items={dock} busy="image" />
    </State>
    <State label="Tones" align="fill">
      <Dock
        label="Tones"
        items={TONES.map((tone) => ({
          id: tone,
          label: tone[0].toUpperCase() + tone.slice(1),
          icon: Container,
          tone
        }))}
      />
    </State>
    <State label="With an image, three columns" align="fill">
      <Dock
        label="Templates"
        columns={3}
        items={[
          { id: 'a', label: 'Ghost', hint: 'Blog and newsletter', image: cover, href: '#' },
          { id: 'b', label: 'Plausible', hint: 'Site statistics', image: cover, href: '#' },
          { id: 'c', label: 'Umami', hint: 'Site statistics', image: cover, href: '#' }
        ]}
      />
    </State>
    <State label="Long hints" align="fill">
      <Dock
        label="Long hints"
        items={dock.map((item) => ({
          ...item,
          hint: 'Deploys again every time you push to the branch you choose'
        }))}
      />
    </State>
    <State label="Long hints, wrapped" align="fill">
      <Dock
        label="Long hints, wrapped"
        wrapHints
        items={dock.map((item) => ({
          ...item,
          hint: 'Deploys again every time you push to the branch you choose'
        }))}
      />
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full"><Dock label="Good" columns={2} items={dock.slice(0, 2)} /></div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <Dock
        label="Bad"
        columns={5}
        items={[...dock, ...dock.map((item) => ({ ...item, id: `${item.id}-2` }))]}
      />
    </div>
  {/snippet}
</ComponentDoc>
