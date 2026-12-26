<script lang="ts">
  import { Tooltip } from '@orchardlabs/ui';
  import { Copy, RotateCcw, Search } from 'lucide-svelte';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import DemoButton from '../DemoButton.svelte';

  const usage = `<script lang="ts">
  import { Tooltip } from '@orchardlabs/ui';
</${'script'}>

<Tooltip text="Copy link" shortcut="mod+c">
  <button type="button" aria-label="Copy link">...</button>
</Tooltip>`;

  const props = [
    { name: 'text', type: 'string', description: 'What it says. Keep it to a few words.' },
    {
      name: 'shortcut',
      type: 'string',
      description: 'Keys shown after the text. mod is ⌘ on a Mac, Ctrl elsewhere.'
    },
    {
      name: 'placement',
      type: 'Placement',
      default: 'top',
      description: 'Preferred side. It flips when there is no room.'
    },
    {
      name: 'delay',
      type: 'number',
      default: '450',
      description: 'Milliseconds of hover before it shows. Focus shows it at once.'
    },
    { name: 'children', type: 'Snippet', description: 'The control it describes.' }
  ];
</script>

<ComponentDoc
  title="Tooltip"
  description="Names an icon button on hover and focus. Escape hides it."
  {usage}
  {props}
>
  <StateGrid>
    <State label="Icon button">
      <Tooltip text="Copy link">
        <DemoButton aria-label="Copy link"><Copy size={16} /></DemoButton>
      </Tooltip>
    </State>
    <State label="With a shortcut">
      <Tooltip text="Search" shortcut="mod+k">
        <DemoButton aria-label="Search"><Search size={16} /></DemoButton>
      </Tooltip>
    </State>
    <State label="Below, no delay">
      <Tooltip text="Restart" placement="bottom" delay={0}>
        <DemoButton aria-label="Restart"><RotateCcw size={16} /></DemoButton>
      </Tooltip>
    </State>
    <State label="Long text wraps">
      <Tooltip text="Turns on again when the build that is running now has finished">
        <DemoButton>Why is this off?</DemoButton>
      </Tooltip>
    </State>
  </StateGrid>
</ComponentDoc>
