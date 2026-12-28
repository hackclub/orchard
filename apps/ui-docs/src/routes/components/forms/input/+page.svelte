<script lang="ts">
  import { Search } from 'lucide-svelte';
  import { Field, Input } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { show } from '../pseudo';

  const props = [
    { name: 'value', type: 'string | number | null', default: "''", description: 'Bindable.' },
    {
      name: 'element',
      type: 'HTMLInputElement | null',
      default: 'null',
      description: 'Bindable. The input itself.'
    },
    { name: 'label', type: 'string', description: 'Accessible name when there is no Field.' },
    { name: 'error', type: 'boolean', default: 'false', description: 'Marks the value invalid.' },
    { name: 'icon', type: 'IconComponent', description: 'Icon at the start.' },
    { name: 'suffix', type: 'string | Snippet', description: 'Unit or control at the end.' },
    { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: 'Height.' },
    {
      name: 'width',
      type: "'full' | 'short'",
      default: "'full'",
      description: 'Short suits numbers and codes.'
    },
    { name: 'mono', type: 'boolean', default: 'false', description: 'Monospace text.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks typing.' },
    { name: 'tooltip', type: 'string', description: 'Tooltip on hover and focus.' }
  ];

  const keys = [
    { keys: ['Tab'], action: 'Moves to the field and selects its text' },
    { keys: ['Space'], action: 'Opens the calendar from a date field. F4 does too.' },
    { keys: ['Alt', '↓'], action: 'Opens the calendar from a date field.' },
    { keys: ['←', '→'], action: 'Moves by a day in the calendar.' },
    { keys: ['↑', '↓'], action: 'Moves by a week in the calendar.' },
    { keys: ['Page Up', 'Page Down'], action: 'Moves by a month in the calendar.' },
    { keys: ['Shift', 'Page Up'], action: 'Moves by a year, with Page Down too.' },
    { keys: ['Home', 'End'], action: 'Goes to the start or end of the week.' },
    { keys: ['Enter'], action: 'Picks the day.' },
    { keys: ['Esc'], action: 'Closes the calendar.' }
  ];

  let day = $state('2026-12-24');
  let moment = $state('2026-12-24T09:30');
</script>

<ComponentDoc
  title="Input"
  {props}
  {keys}
  guide={['Show the shape of a value in the placeholder.', 'Use the placeholder as the label.']}
>
  <StateGrid>
    <State label="Empty"><Input label="App name" placeholder="my-app" /></State>
    <State label="Filled"><Input label="App name" value="storefront" /></State>
    <State label="Hover">
      <div class="w-full" {@attach show('hover', '.control')}>
        <Input label="App name" value="storefront" />
      </div>
    </State>
    <State label="Focus">
      <div class="w-full" {@attach show('focus', '.control')}>
        <Input label="App name" value="storefront" />
      </div>
    </State>
    <State label="Disabled"><Input label="App name" value="storefront" disabled /></State>
    <State label="Read only"><Input label="App ID" value="app_7f3k9d" mono readonly /></State>
    <State label="Invalid, in a Field with an error">
      <Field label="App name" error="That name is taken" messageAlign="text" class="w-full">
        <Input value="storefront" />
      </Field>
    </State>
    <State label="Icon">
      <Input
        type="search"
        icon={Search}
        label="Search apps"
        placeholder="storefront"
        class="w-full"
      />
    </State>
    <State label="Suffix"><Input label="Memory" value="512" suffix="MB" class="w-full" /></State>
    <State label="Date"><Input type="date" label="Restore day" bind:value={day} /></State>
    <State label="Date and time">
      <Input type="datetime-local" label="Restore to" bind:value={moment} class="w-full" />
    </State>
    <State label="Date and time with limits">
      <Input
        type="datetime-local"
        label="Maintenance starts"
        value="2026-12-24T09:30"
        min="2026-12-10T09:00"
        max="2027-01-20T18:00"
      />
    </State>
    <State label="Number"><Input type="number" label="Retries" value={3} min={0} max={10} /></State>
    <State label="Any number"
      ><Input type="number" label="Threshold" value={1.5} min={0} max={3} step="any" /></State
    >
    <State label="Short"><Input label="Port" value="8080" width="short" /></State>
    <State label="Small"><Input size="sm" label="App name" value="storefront" /></State>
    <State label="Large"><Input size="lg" label="App name" value="storefront" /></State>
    <State label="Monospace">
      <Input mono label="Start command" value="node build/index.js" />
    </State>
    <State label="Long text">
      <div class="w-full" data-allow-clip>
        <Field label="Address customers open when they pay an invoice from an email" class="w-full">
          <Input
            value="https://billing.internal.storefront.example.com/invoices/2026/december?export=pdf"
          />
        </Field>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <Field label="Domain" class="w-full max-w-60"><Input placeholder="shop.example.com" /></Field>
  {/snippet}
  {#snippet bad()}
    <div class="w-full max-w-60"><Input label="Domain" placeholder="Enter your domain here" /></div>
  {/snippet}
</ComponentDoc>
