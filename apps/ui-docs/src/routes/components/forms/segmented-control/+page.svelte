<script lang="ts">
  import { LayoutGrid, List, Monitor, Moon, Sun } from 'lucide-svelte';
  import { Button, Input, SegmentedControl, Select } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { show } from '../pseudo';

  let range = $state('week');
  let ringed = $state('week');
  let view = $state('grid');
  let small = $state('day');
  let large = $state('day');
  let theme = $state('system');
  let grown = $state('week');
  let partial = $state('day');
  let counted = $state('day');
  let changes = $state(0);
  let period = $state('week');

  const ranges = [
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' }
  ];
  const ringedOption = $derived(
    `.opt:nth-of-type(${ranges.findIndex((option) => option.value === ringed) + 1})`
  );
  const views = [
    { value: 'grid', label: 'Grid', icon: LayoutGrid },
    { value: 'list', label: 'List', icon: List }
  ];
  const themes = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor }
  ];
  let periods = $state.raw([
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' }
  ]);
  const quarter = { value: 'quarter', label: 'Quarter' };

  const partly = [
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week', disabled: true },
    { value: 'month', label: 'Month', disabled: true, tip: 'Needs a month of data' }
  ];
  const long = [
    { value: 'a', label: 'Production deployments from main' },
    { value: 'b', label: 'Pull request previews' }
  ];

  const rows = [
    { size: 'sm', label: 'Small row' },
    { size: 'md', label: 'Medium row' },
    { size: 'lg', label: 'Large row' }
  ] as const;
  const regions = [
    { value: 'hel', label: 'Helsinki' },
    { value: 'fra', label: 'Frankfurt' }
  ];

  const props = [
    {
      name: 'options',
      type: 'SegmentedOption[]',
      description: 'Required. value and label, plus icon, hint, disabled, tip.'
    },
    { name: 'value', type: 'string', description: 'Required. Bindable.' },
    { name: 'label', type: 'string', description: 'Required. Accessible name of the group.' },
    { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: 'Height.' },
    { name: 'grow', type: 'boolean', default: 'false', description: 'Fills the width evenly.' },
    {
      name: 'iconOnly',
      type: 'boolean',
      default: 'false',
      description: 'Shows icons, with labels as tooltips.'
    },
    {
      name: 'truncate',
      type: 'boolean',
      default: 'false',
      description: 'Shortens labels that do not fit.'
    },
    {
      name: 'focusRing',
      type: "'jump' | 'slide'",
      default: "'slide'",
      description: 'The focus ring glides either way. Jump stays so older code keeps working.'
    },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks every option.' },
    {
      name: 'onchange',
      type: '(value: string) => void',
      description: 'Runs on click, Space or Enter. Arrow keys only move focus.'
    },
    { name: 'tooltip', type: 'string', description: 'Tooltip on hover and focus.' }
  ];

  const keys = [
    { keys: ['←', '→'], action: 'Moves between options' },
    { keys: ['Enter', 'Space'], action: 'Picks the focused option' }
  ];
</script>

<ComponentDoc
  title="Segmented control"
  {props}
  guide={['Keep labels to one short word.', 'Fit whole sentences into the segments.']}
  {keys}
>
  <StateGrid columns={2}>
    <State label="Default">
      <SegmentedControl focusRing="slide" label="Range" options={ranges} bind:value={range} />
    </State>
    <State label="Hover">
      <div class="flex min-w-0" {@attach show('hover', '.opt:first-of-type')}>
        <SegmentedControl focusRing="slide" label="Range, hover" options={ranges} value="week" />
      </div>
    </State>
    <State label="Focus">
      <div class="flex min-w-0" {@attach show('focus', ringedOption)}>
        <SegmentedControl
          focusRing="slide"
          label="Range, focus"
          options={ranges}
          bind:value={ringed}
        />
      </div>
    </State>
    <State label="Disabled">
      <SegmentedControl
        focusRing="slide"
        label="Range, disabled"
        options={ranges}
        value="week"
        disabled
      />
    </State>
    <State label="Options disabled">
      <SegmentedControl
        focusRing="slide"
        label="Range, partly disabled"
        options={partly}
        bind:value={partial}
      />
    </State>
    <State label="Icons and text">
      <SegmentedControl focusRing="slide" label="View" options={views} bind:value={view} />
    </State>
    <State label="Icons only">
      <SegmentedControl
        focusRing="slide"
        label="Theme"
        options={themes}
        bind:value={theme}
        iconOnly
      />
    </State>
    <State label="Small">
      <SegmentedControl
        focusRing="slide"
        label="Range, small"
        size="sm"
        options={ranges}
        bind:value={small}
      />
    </State>
    <State label="Large">
      <SegmentedControl label="Range, large" size="lg" options={ranges} bind:value={large} />
    </State>
    <State label="Fills the width">
      <SegmentedControl
        focusRing="slide"
        label="Range, full width"
        options={ranges}
        bind:value={grown}
        grow
      />
    </State>
    <State label="With onchange">
      <div class="grid min-w-0 gap-2">
        <SegmentedControl
          focusRing="slide"
          label="Range, counted"
          options={ranges}
          bind:value={counted}
          onchange={() => changes++}
        />
        <span class="text-caption text-muted">Changes: {changes}</span>
      </div>
    </State>
    <State label="Options that change">
      <div class="grid w-full min-w-0 grid-cols-1 gap-2">
        <SegmentedControl label="Period" options={periods} bind:value={period} grow />
        <div class="flex gap-2">
          <Button size="sm" onclick={() => (periods = [...periods.slice(1), periods[0]])}
            >Reorder</Button
          >
          <Button
            size="sm"
            onclick={() =>
              (periods = periods.includes(quarter)
                ? periods.filter((each) => each !== quarter)
                : [quarter, ...periods])}>{periods.includes(quarter) ? 'Remove' : 'Add'}</Button
          >
        </div>
      </div>
    </State>
    <State label="Long text">
      <div class="w-full min-w-0" data-allow-clip>
        <SegmentedControl
          focusRing="slide"
          label="Deployments"
          options={long}
          value="a"
          grow
          truncate
        />
      </div>
    </State>
  </StateGrid>

  <StateGrid columns={1}>
    {#each rows as { size, label } (size)}
      <State {label}>
        <div class="flex w-full flex-wrap items-center gap-2">
          <Button {size}>Export</Button>
          <Input {size} width="short" value="storefront" aria-label="App, {size}" />
          <div class="w-40">
            <Select {size} value="hel" options={regions} label="Region, {size}" />
          </div>
          <SegmentedControl {size} label="Period, {size}" options={ranges} value="day" />
        </div>
      </State>
    {/each}
  </StateGrid>

  {#snippet good()}
    <SegmentedControl focusRing="slide" label="Layout" value="grid" options={views} />
  {/snippet}
  {#snippet bad()}
    <SegmentedControl
      focusRing="slide"
      label="Layout"
      value="a"
      options={[
        { value: 'a', label: 'Show as a grid' },
        { value: 'b', label: 'Show as a list' }
      ]}
    />
  {/snippet}
</ComponentDoc>
