<script lang="ts">
  import { Aura, ImageField } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import Stage from '../Stage.svelte';

  const props = [
    {
      name: 'src',
      type: 'string | null',
      description: 'A picture to take the colours from. The name is used if it can’t be read.'
    },
    {
      name: 'name',
      type: 'string',
      default: 'orchard',
      description: 'Picks the colours when there is no picture.'
    },
    { name: 'class', type: 'string', description: 'Extra classes, for its size.' }
  ];

  const setup = {
    title: 'Pictures from another site',
    code: `import { configureImages } from '@orchardlabs/ui';

configureImages({
  proxy: (url) => \`/asset-proxy?u=\${encodeURIComponent(url)}\`
});`
  };

  const names = ['mercury', 'web', 'ember', 'lantern', 'riverside', 'worker'];

  let own = $state<string | null>(null);
  const upload = async (file: File) => URL.createObjectURL(file);
</script>

<ComponentDoc
  title="Aura"
  {props}
  {setup}
  guide={['Fade it out before the text starts.', 'Use two on one page.']}
>
  <StateGrid columns={1}>
    <State label="From a name" align="fill">
      <div class="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {#each names as name (name)}<figure class="m-0 grid gap-2">
            <Aura {name} class="h-24 rounded-card" />
            <figcaption class="text-callout text-muted">{name}</figcaption>
          </figure>{/each}
      </div>
    </State>
    <State label="Your own picture" align="fill">
      <div class="grid gap-4">
        <Aura src={own} name="riverside" class="h-48 rounded-card" />
        <ImageField {upload} bind:value={own} />
      </div>
    </State>
    <State label="Project page, 544 px tall" align="fill">
      <Stage width={1200} height={544}><Aura name="lantern" class="h-full" /></Stage>
    </State>
    <State label="Page header, 160 px tall" align="fill">
      <Aura name="web" class="h-40 rounded-card" />
    </State>
    <State label="Spotlight banner, 144 px tall" align="fill">
      <Aura name="worker" class="h-36 rounded-card" />
    </State>
  </StateGrid>

  {#snippet good()}<div class="w-full overflow-hidden rounded-card border border-edge">
      <Aura name="riverside" class="h-16 mask-b-from-20%" />
      <p class="p-3 text-body">riverside</p>
    </div>{/snippet}
  {#snippet bad()}<div class="grid w-full grid-cols-2 gap-2">
      <Aura name="riverside" class="h-20 rounded-card" /><Aura
        name="lantern"
        class="h-20 rounded-card"
      />
    </div>{/snippet}
</ComponentDoc>
