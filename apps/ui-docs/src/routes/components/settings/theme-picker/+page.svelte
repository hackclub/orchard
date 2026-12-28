<script lang="ts">
  import { Card, SettingRow, SwatchPicker, ThemePicker } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'mode',
      type: "'auto' | 'light' | 'dark'",
      default: "'auto'",
      description: 'Light, dark or the system setting, bindable.'
    },
    {
      name: 'presetId',
      type: 'string | null',
      default: "'orchard'",
      description: 'The picked palette, bindable. Null when the colors are custom.'
    },
    {
      name: 'spec',
      type: 'ThemeSpec',
      default: 'Orchard',
      description: 'Where the points sit on the wheel, how many, blend and grain. Bindable.'
    },
    {
      name: 'scheme',
      type: "'light' | 'dark'",
      description: 'Draws the wheel for this scheme. Follows the page when left out.'
    },
    { name: 'onmode', type: '(mode: ThemeMode) => void', description: 'Called on a new mode.' },
    { name: 'onpreset', type: '(id: string) => void', description: 'Called on a new palette.' },
    {
      name: 'onpreview',
      type: '(spec: ThemeSpec) => void',
      description: 'Called while the wheel is dragged.'
    },
    {
      name: 'onspec',
      type: '(spec: ThemeSpec) => void',
      description: 'Called when a color change is done. Save here.'
    },
    { name: 'children', type: 'Snippet', description: 'More SettingRows, after the palettes.' }
  ];
  const keys = [
    { keys: ['←', '→', '↑', '↓'], action: 'Moves every color on the wheel.' },
    { keys: ['Shift', '→'], action: 'Moves them further.' }
  ];

  const classic = [
    { value: 'denim', label: 'Denim', fill: 'var(--status-info-solid)' },
    { value: 'moss', label: 'Moss', fill: 'var(--status-success-solid)' }
  ];
</script>

<ComponentDoc
  title="Theme picker"
  truncates
  {props}
  {keys}
  guide={['Set every color from one wheel.', 'Ask for each color on its own.']}
>
  <StateGrid columns={1}>
    <State align="fill" label="Default"><Card title="Theme"><ThemePicker /></Card></State>
    <State align="fill" label="Three colors, always dark"
      ><Card title="Theme"
        ><ThemePicker
          mode="dark"
          presetId={null}
          spec={{ angle: 200, radius: 0.7, count: 3, blend: 0.6, grain: 0.2 }}
          scheme="dark"
        /></Card
      ></State
    >
    <State align="fill" label="With another row"
      ><Card title="Theme"
        ><ThemePicker
          ><SettingRow label="Classic"
            ><SwatchPicker label="Classic themes" options={classic} /></SettingRow
          ></ThemePicker
        ></Card
      ></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full"><Card title="Theme"><ThemePicker /></Card></div>{/snippet}
  {#snippet bad()}<div class="flex w-full flex-col gap-3">
      {#each ['Background', 'Text', 'Border', 'Accent'] as name (name)}<SettingRow label={name}
          ><SwatchPicker label={name} options={classic} /></SettingRow
        >{/each}
    </div>{/snippet}
</ComponentDoc>
