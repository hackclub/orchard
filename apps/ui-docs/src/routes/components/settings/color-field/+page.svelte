<script lang="ts">
  import { ColorField } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'label', type: 'string', description: 'Name of the color.' },
    { name: 'value', type: 'string', description: 'Hex color, bindable.' },
    { name: 'description', type: 'string', default: "''", description: 'Where the color is used.' },
    {
      name: 'against',
      type: 'string',
      description: 'The other color, as hex or var(--token). Shows the contrast in the picker.'
    },
    {
      name: 'againstRole',
      type: "'background' | 'text'",
      default: "'background'",
      description: 'Which of the two the other color is.'
    },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    {
      name: 'onchange',
      type: '(value: string) => void',
      description: 'Called with a full lowercase hex color.'
    }
  ];
  const keys = [
    { keys: ['Enter'], action: 'Applies the hex value.' },
    { keys: ['Esc'], action: 'Goes back to the last color.' },
    { keys: ['Space'], action: 'Opens the picker from the swatch.' }
  ];

  let accent = $state('#4f6bed');

  function typeBadHex(root: HTMLElement) {
    const input = root.querySelector<HTMLInputElement>('input[type=text]')!;
    input.value = '#2f7';
    input.value += 'd';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
</script>

<ComponentDoc
  title="Color field"
  {props}
  {keys}
  guide={['Name what the color changes.', 'Name the color itself.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Default"
      ><ColorField label="Accent" bind:value={accent} against="var(--bg-app)" /></State
    >
    <State align="fill" label="With description"
      ><ColorField label="Accent" description="Buttons and links" value="#2f7d4f" /></State
    >
    <State align="fill" label="Error, unfinished hex"
      ><div {@attach typeBadHex}><ColorField label="Accent" value="#2f7d4f" /></div></State
    >
    <State align="fill" label="Disabled, while saving"
      ><ColorField label="Accent" value="#2f7d4f" disabled /></State
    >
    <State align="fill" label="Long label"
      ><ColorField
        label="Sign-in page background behind the logo"
        description="Shown to everyone who signs in with single sign-on"
        value="#101418"
      /></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full max-w-72">
      <ColorField label="Accent" value="#2f7d4f" />
    </div>{/snippet}
  {#snippet bad()}<div class="w-full max-w-72">
      <ColorField label="Green" value="#2f7d4f" />
    </div>{/snippet}
</ComponentDoc>
