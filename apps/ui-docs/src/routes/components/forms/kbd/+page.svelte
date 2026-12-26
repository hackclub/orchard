<script lang="ts">
  import { Kbd } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'keys', type: 'string | string[]', description: 'Required. One key, or a combination.' }
  ];
</script>

<ComponentDoc
  title="Kbd"
  description="Shows a keyboard shortcut."
  {props}
  guide={['Give each key a cap of its own.', 'Write the whole shortcut in one cap.']}
>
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

  {#snippet good()}
    <Kbd keys={['Ctrl', 'Shift', 'P']} />
  {/snippet}
  {#snippet bad()}
    <Kbd keys="Ctrl+Shift+P" />
  {/snippet}
</ComponentDoc>
