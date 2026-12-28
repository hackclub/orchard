<script lang="ts">
  import { ColorField, ColorPicker, Field } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'value', type: 'string', default: "'#000000'", description: 'Hex color, bindable.' },
    { name: 'label', type: 'string', description: 'What the color changes.' },
    {
      name: 'format',
      type: "'rgb' | 'hsl' | 'oklch'",
      default: "'rgb'",
      description: 'Which numbers show, bindable.'
    },
    {
      name: 'alpha',
      type: 'boolean',
      default: 'false',
      description: 'Adds opacity. The hex gets two more digits below 100%.'
    },
    {
      name: 'against',
      type: 'string',
      description: 'The other color, as hex or var(--token). Shows the contrast between them.'
    },
    {
      name: 'againstRole',
      type: "'background' | 'text'",
      default: "'background'",
      description: 'Which of the two the other color is.'
    },
    {
      name: 'contrastTarget',
      type: 'number',
      default: '4.5',
      description: 'Lowest contrast that passes. Use 3 for icons and large text.'
    },
    {
      name: 'swatches',
      type: '{ value, label }[]',
      default: 'theme colors',
      description: 'Colors offered first, as hex or var(--token).'
    },
    {
      name: 'recentKey',
      type: 'string | null',
      default: "'orchard-ui:recent-colors'",
      description: 'Where the last 7 colors are stored. Null keeps none.'
    },
    {
      name: 'inline',
      type: 'boolean',
      default: 'false',
      description: 'Shows the picker in the page, without a button.'
    },
    {
      name: 'open',
      type: 'boolean',
      default: 'false',
      description: 'Whether it is open, bindable.'
    },
    { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: 'Button size.' },
    {
      name: 'placement',
      type: 'Placement',
      default: "'bottom-start'",
      description: 'Side it opens on.'
    },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    { name: 'name', type: 'string', description: 'Sends the value with a form.' },
    {
      name: 'trigger',
      type: 'Snippet<[props, open]>',
      description: 'Your own button. Spread the props onto it.'
    },
    {
      name: 'onchange',
      type: '(value: string) => void',
      description: 'Called on every change, also during a drag.'
    }
  ];
  const keys = [
    { keys: ['←', '→'], action: 'Changes saturation, hue or opacity by 1.' },
    { keys: ['↑', '↓'], action: 'Changes brightness, or the number in a field, by 1.' },
    { keys: ['Shift', '↑'], action: 'Moves ten times as far, with any arrow key.' },
    { keys: ['Home', 'End'], action: 'Goes to either end.' },
    { keys: ['Esc'], action: 'Closes the picker.' }
  ];
  const brand = [
    { value: '#ec3750', label: 'Red' },
    { value: '#ff8c37', label: 'Orange' },
    { value: '#33d6a6', label: 'Green' },
    { value: '#338eda', label: 'Blue' },
    { value: '#a633d6', label: 'Purple' }
  ];

  let accent = $state('#4f6bed');
  let overlay = $state('#1476dd99');
  let cover = $state('#33d6a6');
</script>

<ComponentDoc
  title="Color picker"
  {props}
  {keys}
  guide={[
    'Show the contrast when people have to read the color.',
    'Offer a full picker when only a few colors fit. Use a swatch picker.'
  ]}
>
  <StateGrid columns={2}>
    <State align="fill" label="In the page">
      <ColorPicker inline label="Accent" bind:value={accent} against="var(--bg-app)" />
    </State>
    <State align="fill" label="Opacity">
      <ColorPicker inline alpha label="Overlay" bind:value={overlay} format="hsl" />
    </State>
    <State label="Button"><ColorPicker label="Accent" bind:value={accent} /></State>
    <State label="In a field">
      <Field label="Cover color"><ColorPicker label="Cover color" bind:value={cover} /></Field>
    </State>
    <State label="Own swatches">
      <ColorPicker label="Cover color" bind:value={cover} swatches={brand} />
    </State>
    <State label="Contrast"
      ><ColorPicker label="Link" value="#8fa2f5" against="#ffffff" format="oklch" /></State
    >
    <State label="Small"><ColorPicker size="sm" label="Accent" value="#2f7d4f" /></State>
    <State label="Large"><ColorPicker size="lg" label="Accent" value="#2f7d4f" /></State>
    <State label="Disabled"><ColorPicker disabled label="Accent" value="#2f7d4f" /></State>
    <State align="fill" label="Beside its value">
      <ColorField label="Accent" bind:value={accent} against="var(--bg-app)" />
    </State>
  </StateGrid>

  {#snippet good()}
    <ColorPicker inline label="Link" value="#4f6bed" against="#ffffff" />
  {/snippet}
  {#snippet bad()}
    <ColorPicker
      inline
      label="Status"
      value="#ec3750"
      recentKey={null}
      swatches={brand.slice(0, 3)}
    />
  {/snippet}
</ComponentDoc>
