<script lang="ts">
  import { SwatchPicker } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'options',
      type: 'Swatch[]',
      description: 'Each has a value, label, fill and an optional dot color.'
    },
    {
      name: 'value',
      type: 'string | null',
      default: 'null',
      description: 'The picked swatch, bindable.'
    },
    { name: 'label', type: 'string', description: 'Name for screen readers.' },
    { name: 'size', type: 'number', default: '24', description: 'Swatch size in px.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    { name: 'onchange', type: '(value: string) => void', description: 'Called on every pick.' }
  ];
  const keys = [
    { keys: ['→', '↓'], action: 'Picks the next swatch.' },
    { keys: ['←', '↑'], action: 'Picks the previous swatch.' }
  ];

  const colors = [
    { value: 'red', label: 'Red', fill: 'var(--status-error-solid)' },
    { value: 'amber', label: 'Amber', fill: 'var(--status-warning-solid)' },
    { value: 'green', label: 'Green', fill: 'var(--status-success-solid)' },
    { value: 'blue', label: 'Blue', fill: 'var(--status-info-solid)' }
  ];
  const themes = [
    { value: 'paper', label: 'Paper', fill: 'var(--neutral-2)', dot: 'var(--status-info-solid)' },
    {
      value: 'night',
      label: 'Night',
      fill: 'var(--neutral-10)',
      dot: 'var(--status-success-solid)'
    }
  ];
  const hues = Array.from({ length: 36 }, (_, i) => ({
    value: `h${i * 10}`,
    label: `Hue ${i * 10}`,
    fill: `oklch(0.65 0.15 ${i * 10})`
  }));
  const near = Array.from({ length: 5 }, (_, i) => ({
    value: `n${i}`,
    label: `Green ${i + 1}`,
    fill: `oklch(${0.6 + i * 0.01} 0.12 150)`
  }));
  let color = $state('green');
</script>

<ComponentDoc
  title="Swatch picker"
  {props}
  {keys}
  guide={['Keep colors people can tell apart.', 'Offer near-identical shades.']}
>
  <StateGrid columns={2}>
    <State align="start" label="Default"
      ><SwatchPicker label="Accent" options={colors} bind:value={color} /></State
    >
    <State align="start" label="Nothing picked"
      ><SwatchPicker label="Accent" options={colors} /></State
    >
    <State align="start" label="With dots"
      ><SwatchPicker label="Theme" options={themes} value="night" /></State
    >
    <State align="start" label="Larger"
      ><SwatchPicker label="Accent" options={colors} value="blue" size={32} /></State
    >
    <State align="start" label="Disabled, while saving"
      ><SwatchPicker label="Accent" options={colors} value="green" disabled /></State
    >
    <State align="start" label="Long list, wraps"
      ><SwatchPicker label="Hue" options={hues} value="h120" /></State
    >
  </StateGrid>

  {#snippet good()}<SwatchPicker label="Accent" options={colors} value="green" />{/snippet}
  {#snippet bad()}<SwatchPicker label="Accent" options={near} value="n1" />{/snippet}
</ComponentDoc>
