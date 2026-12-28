<script lang="ts">
  import { Slider } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'value', type: 'number', default: '1', description: 'The number, bindable.' },
    { name: 'min', type: 'number', default: '0', description: 'Left end.' },
    { name: 'max', type: 'number', default: '10', description: 'Right end.' },
    { name: 'step', type: 'number', default: '1', description: 'Distance between stops.' },
    { name: 'label', type: 'string', description: 'Name for screen readers.' },
    { name: 'ticks', type: 'boolean', default: 'false', description: 'Marks each stop, up to 20.' },
    {
      name: 'showValue',
      type: 'boolean',
      default: 'false',
      description: 'Shows the number at the end.'
    },
    {
      name: 'track',
      type: 'string',
      description: 'CSS background of the track, for a value the color explains.'
    },
    { name: 'thumb', type: 'string', description: 'CSS background of the thumb on such a track.' },
    { name: 'valueText', type: 'string', description: 'The value as it is read aloud.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    { name: 'onchange', type: '(value: number) => void', description: 'Called on every new stop.' }
  ];
  const keys = [
    { keys: ['→', '↑'], action: 'Moves one stop up.' },
    { keys: ['←', '↓'], action: 'Moves one stop down.' },
    { keys: ['Shift', '→'], action: 'Moves ten stops, with any arrow key.' },
    { keys: ['PageUp', 'PageDown'], action: 'Moves five stops.' },
    { keys: ['Home', 'End'], action: 'Goes to either end.' }
  ];

  let blend = $state(60);
  let replicas = $state(3);
  let warmth = $state(70);
</script>

<ComponentDoc
  title="Slider"
  {props}
  {keys}
  guide={[
    'Use it when seeing the effect matters more than the exact number.',
    'Use it for a value people know exactly.'
  ]}
>
  <StateGrid columns={2}>
    <State align="fill" label="Default"><Slider label="Blend" bind:value={blend} max={100} /></State
    >
    <State align="fill" label="Ticks and value"
      ><Slider label="Replicas" bind:value={replicas} min={1} max={7} ticks showValue /></State
    >
    <State align="fill" label="Colored track"
      ><Slider
        label="Warmth"
        bind:value={warmth}
        max={100}
        track="linear-gradient(to right, #7db7ff, #ffffff, #ffb35c)"
        valueText="{warmth}%"
      /></State
    >
    <State align="fill" label="Lowest"><Slider label="Grain" value={0} max={100} /></State>
    <State align="fill" label="Highest"><Slider label="Grain" value={100} max={100} /></State>
    <State align="fill" label="Disabled, while saving"
      ><Slider label="Replicas" value={3} min={1} max={7} ticks showValue disabled /></State
    >
    <State align="fill" label="Long value"
      ><Slider label="Requests" value={750000} max={1000000} step={50000} showValue /></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full max-w-60">
      <Slider label="Grain" value={40} max={100} />
    </div>{/snippet}
  {#snippet bad()}<div class="w-full max-w-60">
      <Slider label="Port" value={5432} max={65535} showValue />
    </div>{/snippet}
</ComponentDoc>
