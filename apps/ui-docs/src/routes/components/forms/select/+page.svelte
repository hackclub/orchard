<script lang="ts">
  import { Button, Field, Select, SelectTrigger } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import Picker from '../Picker.svelte';
  import { show } from '../pseudo';

  let region = $state('hel');
  let changes = $state(0);
  let cleared = $state<string | null>('hel');
  let branch = $state<string | null>('release');

  const regions = [
    { value: 'hel', label: 'Helsinki' },
    { value: 'fra', label: 'Frankfurt' },
    { value: 'ash', label: 'Ashburn' }
  ];
  const machines = [
    {
      value: 'long',
      label: 'Helsinki, dedicated machine reserved for customer-invoices-export-worker'
    },
    { value: 'fra', label: 'Frankfurt' }
  ];
  const switches = [
    { value: 'on', label: 'On' },
    { value: 'off', label: 'Off' }
  ];
  const branches = [
    'main',
    'release',
    'feature/invoices',
    'feature/customer-invoices-export-with-timezones-and-locales'
  ].map((name) => ({ value: name, label: name }));

  const stations = Array.from({ length: 200 }, (_, i) => ({
    value: String(i + 1),
    label: `Station ${i + 1}`
  }));

  const props = [
    { name: 'value', type: 'string', default: "''", description: 'Bindable.' },
    {
      name: 'options',
      type: 'DropdownOption[]',
      description: 'Value and label, with optional description, icon, mono and disabled.'
    },
    {
      name: 'children',
      type: 'Snippet',
      description: 'Option elements, instead of options.'
    },
    { name: 'placeholder', type: 'string', description: 'Shown when no option is chosen.' },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      default: "'md'",
      description: 'Height of the button and its options.'
    },
    { name: 'label', type: 'string', description: 'Accessible name when there is no Field.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    { name: 'tooltip', type: 'string', description: 'Tooltip on hover and focus.' }
  ];

  const keys = [
    { keys: ['↑', '↓'], action: 'Opens the list and moves between options' },
    { keys: ['Enter', 'Space'], action: 'Picks the option' },
    { keys: ['Esc'], action: 'Closes the list' }
  ];
</script>

<ComponentDoc
  title="Select"
  {props}
  guide={['Use it for a list everyone knows.', 'Hide two options behind a list.']}
  {keys}
>
  <StateGrid>
    <State label="Default">
      <Select label="Region" bind:value={region} options={regions} />
    </State>
    <State label="Hover">
      <div class="w-full" {@attach show('hover', '.trigger')}>
        <Select label="Region" value="hel" options={regions} />
      </div>
    </State>
    <State label="Focus">
      <div class="w-full" {@attach show('focus', '.trigger')}>
        <Select label="Region" value="hel" options={regions} />
      </div>
    </State>
    <State label="Disabled">
      <Select label="Region" value="hel" disabled options={regions} />
    </State>
    <State label="Invalid, in a Field with an error">
      <Field label="Region" error="Frankfurt is full" messageAlign="text" class="w-full">
        <Select value="fra" options={regions} />
      </Field>
    </State>
    <State label="Small">
      <Select size="sm" label="Region" value="hel" options={regions} />
    </State>
    <State label="Large">
      <Select size="lg" label="Region" value="hel" options={regions} />
    </State>
    <State label="In a form">
      <form class="flex w-full items-center gap-2">
        <div class="min-w-0 flex-1">
          <Select name="region" label="Region" value="fra" options={regions} />
        </div>
        <Button type="reset">Reset</Button>
      </form>
    </State>
    <State label="With onchange">
      <div class="grid w-full gap-1">
        <Select label="Region" value="hel" options={regions} onchange={() => (changes += 1)} />
        <p class="text-callout text-muted">Changes: {changes}</p>
      </div>
    </State>
    <State label="Empty list">
      <Select options={[]} label="Volume" placeholder="Choose a volume" />
    </State>
    <State label="Two hundred options">
      <Select value="150" options={stations} label="Station" />
    </State>
    <State label="Option elements">
      <Select value="east" label="Zone">
        <option value="west">West wing</option>
        <option value="east">East wing</option>
      </Select>
    </State>
    <State label="Long text">
      <Field
        label="Where the nightly export for customers in several timezones runs"
        class="w-full"
      >
        <div data-allow-clip>
          <Select value="long" options={machines} />
        </div>
      </Field>
    </State>
  </StateGrid>

  <h3 class="mt-4 text-title-3 text-fg">SelectTrigger</h3>
  <StateGrid>
    <State label="Empty"
      ><Picker name="Region" options={regions} placeholder="Pick a region" /></State
    >
    <State label="Filled"
      ><Picker name="Region" options={regions} prefix="Region" value="hel" /></State
    >
    <State label="Open"><Picker name="Region" options={regions} value="hel" open /></State>
    <State label="Clearable">
      <Picker
        name="Region"
        options={regions}
        placeholder="Any region"
        label="Region: {regions.find((r) => r.value === cleared)?.label ?? 'any'}"
        bind:value={cleared}
        onclear={() => (cleared = null)}
      />
    </State>
    <State label="Small"><Picker name="Region" options={regions} value="hel" size="sm" /></State>
    <State label="Large"><Picker name="Region" options={regions} value="hel" size="lg" /></State>
    <State label="In a field">
      <Field label="Branch" class="w-full">
        <Picker
          name="Branch"
          options={branches}
          placeholder="main"
          bind:value={branch}
          block
          onclear={() => (branch = null)}
        />
      </Field>
    </State>
    <State label="Loading"><SelectTrigger value="Helsinki" loading /></State>
    <State label="Disabled"><SelectTrigger value="Helsinki" disabled /></State>
    <State label="Block"><Picker name="Region" options={regions} value="hel" block /></State>
    <State label="Small, block"
      ><Picker name="Region" options={regions} value="hel" size="sm" block /></State
    >
    <State label="Identifier"
      ><Picker name="Branch" options={branches} value="feature/invoices" mono /></State
    >
    <State label="Long text">
      <div class="w-full" data-allow-clip>
        <Picker
          name="Branch"
          options={branches}
          value="feature/customer-invoices-export-with-timezones-and-locales"
          block
        />
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <Field label="Location" class="w-full max-w-60">
      <Select value="hel" options={regions} />
    </Field>
  {/snippet}
  {#snippet bad()}
    <Field label="Backups" class="w-full max-w-60">
      <Select value="on" options={switches} />
    </Field>
  {/snippet}
</ComponentDoc>
