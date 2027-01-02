<script lang="ts">
  import { ToneTile } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Box, Check, CircleX } from 'lucide-svelte';

  const props = [
    { name: 'tone', type: "StatusKind | 'accent'", default: 'neutral', description: 'Its colour.' },
    { name: 'children', type: 'Snippet', description: 'An icon.' },
    { name: 'size', type: 'number', default: '36', description: 'Width and height in pixels.' },
    { name: 'solid', type: 'boolean', default: 'false', description: 'Filled in the full colour.' },
    {
      name: 'label',
      type: 'string',
      description: 'Name for screen readers. Leave out beside text that says it.'
    },
    { name: 'class', type: 'string', description: 'Extra classes.' }
  ];

  const tones = ['neutral', 'accent', 'info', 'success', 'warning', 'error'] as const;
</script>

<ComponentDoc
  title="Tone tile"
  {props}
  guide={['Match the tone to what happened.', 'Use a tone for decoration.']}
>
  <StateGrid columns={2}>
    <State label="Tones">
      <div class="flex flex-wrap items-center gap-3">
        {#each tones as tone (tone)}<ToneTile {tone}><Box size={16} /></ToneTile>{/each}
      </div>
    </State>
    <State label="Solid">
      <div class="flex flex-wrap items-center gap-3">
        {#each tones as tone (tone)}<ToneTile {tone} solid><Box size={16} /></ToneTile>{/each}
      </div>
    </State>
    <State label="Sizes">
      <div class="flex flex-wrap items-center gap-3">
        <ToneTile size={24}><Box size={13} /></ToneTile><ToneTile size={32}
          ><Box size={16} /></ToneTile
        ><ToneTile size={44}><Box size={20} /></ToneTile>
      </div>
    </State>
    <State label="Solid sizes">
      <div class="flex flex-wrap items-center gap-3">
        <ToneTile tone="info" solid size={32}><Box size={15} /></ToneTile><ToneTile
          tone="success"
          solid
          size={40}><Check size={18} /></ToneTile
        ><ToneTile tone="success" solid size={44}><Check size={20} /></ToneTile>
      </div>
    </State>
    <State label="Named for screen readers">
      <ToneTile tone="error" label="Failed"><CircleX size={16} /></ToneTile>
    </State>
  </StateGrid>

  {#snippet good()}<div class="flex items-center gap-3">
      <ToneTile tone="error"><CircleX size={16} /></ToneTile>Deploy failed
    </div>{/snippet}
  {#snippet bad()}<div class="flex items-center gap-3">
      <ToneTile tone="error"><Box size={16} /></ToneTile>Boxes
    </div>{/snippet}
</ComponentDoc>
