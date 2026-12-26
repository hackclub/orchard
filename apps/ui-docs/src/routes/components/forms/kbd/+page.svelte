<script lang="ts">
  import { Kbd } from '@orchardlabs/ui';
  import ComponentDoc from '$lib/ComponentDoc.svelte';
  import State from '$lib/State.svelte';
  import StateGrid from '$lib/StateGrid.svelte';

  const usage = `<script lang="ts">
  import { Kbd } from '@orchardlabs/ui';
</${'script'}>

<Kbd keys={['Ctrl', 'K']} />`;

  const props = [
    { name: 'keys', type: 'string | string[]', description: 'Required. One key, or a combination.' }
  ];
</script>

<ComponentDoc title="Kbd" description="Shows a keyboard shortcut." {usage} {props}>
  <StateGrid>
    <State label="One key"><Kbd keys="/" /></State>
    <State label="Combination"><Kbd keys={['Ctrl', 'K']} /></State>
    <State label="Named key"><Kbd keys="Esc" /></State>
    <State label="Symbols"><Kbd keys={['⌘', '⇧', 'P']} /></State>
    <State label="In text">
      <p class="text-callout text-fg">Press <Kbd keys="Enter" /> to save</p>
    </State>
    <State label="Long names"><Kbd keys={['Control', 'Shift', 'Backspace']} /></State>
  </StateGrid>
</ComponentDoc>
