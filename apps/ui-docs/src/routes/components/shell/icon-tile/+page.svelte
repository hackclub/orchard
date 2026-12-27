<script lang="ts">
  import { IconTile, Monogram } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { logo } from '../samples';

  const props = [
    { name: 'src', type: 'string | null', description: 'The picture.' },
    {
      name: 'fallback',
      type: 'Snippet',
      description: 'Drawn under the picture, and left alone when it is missing.'
    },
    {
      name: 'alt',
      type: 'string',
      description: 'Text for screen readers. Leave out beside a name.'
    },
    { name: 'tint', type: 'string', description: 'Colour behind a see-through picture.' },
    {
      name: 'eager',
      type: 'boolean',
      default: 'false',
      description: 'Loads straight away, for the top of a page.'
    },
    { name: 'onerror', type: '() => void', description: 'Runs when the picture fails.' },
    { name: 'class', type: 'string', description: 'Extra classes, for its size.' }
  ];
</script>

<ComponentDoc
  title="Icon tile"
  {props}
  guide={['Give every tile a fallback.', 'Leave a blank square.']}
>
  <StateGrid columns={2}>
    <State label="Picture">
      <IconTile src={logo} class="size-10" />
    </State>
    <State label="Fallback">
      <IconTile class="size-10"
        >{#snippet fallback()}<Monogram name="North Pier" size="lg" />{/snippet}</IconTile
      >
    </State>
    <State label="Picture that fails to load">
      <IconTile src="data:image/png;base64,AAAA" class="size-10"
        >{#snippet fallback()}<Monogram name="Riverside" size="lg" />{/snippet}</IconTile
      >
    </State>
    <State label="Tint">
      <IconTile src={logo} tint="var(--accent-3)" class="size-10" />
    </State>
  </StateGrid>

  {#snippet good()}<IconTile class="size-10"
      >{#snippet fallback()}<Monogram name="North Pier" size="lg" />{/snippet}</IconTile
    >{/snippet}
  {#snippet bad()}<IconTile class="size-10 border border-edge" />{/snippet}
</ComponentDoc>
