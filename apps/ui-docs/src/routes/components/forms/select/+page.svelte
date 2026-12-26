<script lang="ts">
  import { Field, Select, SelectTrigger } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { show } from '../pseudo';

  let region = $state('hel');
  let cleared = $state<string | null>('Helsinki');
  let branch = $state<string | null>('release');

  const props = [
    { name: 'value', type: 'string', default: "''", description: 'Bindable.' },
    { name: 'children', type: 'Snippet', description: 'Required. Native option elements.' },
    { name: 'size', type: "'sm' | 'md'", default: "'md'", description: 'Height.' },
    { name: 'label', type: 'string', description: 'Accessible name when there is no Field.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    { name: 'tooltip', type: 'string', description: 'Tooltip on hover and focus.' }
  ];

  const keys = [
    { keys: ['Space'], action: 'Opens the list' },
    { keys: ['↑', '↓'], action: 'Moves to another option' }
  ];
</script>

{#snippet regions()}
  <option value="hel">Helsinki</option>
  <option value="fra">Frankfurt</option>
  <option value="ash">Ashburn</option>
{/snippet}

<ComponentDoc
  title="Select"
  description="Picks one option from the browser's own list. SelectTrigger is the button for a custom one."
  {props}
  guide={['Use it for a list everyone knows.', 'Hide two options behind a list.']}
  {keys}
>
  <StateGrid>
    <State label="Default">
      <Select label="Region" bind:value={region}>{@render regions()}</Select>
    </State>
    <State label="Hover">
      <div class="flex min-w-0" {@attach show('hover', '.select')}>
        <Select label="Region" value="hel">{@render regions()}</Select>
      </div>
    </State>
    <State label="Focus">
      <div class="flex min-w-0" {@attach show('focus', '.select')}>
        <Select label="Region" value="hel">{@render regions()}</Select>
      </div>
    </State>
    <State label="Disabled">
      <Select label="Region" value="hel" disabled>{@render regions()}</Select>
    </State>
    <State label="Invalid, in a Field with an error">
      <Field label="Region" error="Frankfurt is full" class="w-full">
        <Select value="fra">{@render regions()}</Select>
      </Field>
    </State>
    <State label="Small">
      <Select size="sm" label="Region" value="hel">{@render regions()}</Select>
    </State>
    <State label="Long text">
      <Field
        label="Where the nightly export for customers in several timezones runs"
        class="w-full"
      >
        <Select value="long">
          <option value="long"
            >Helsinki, dedicated machine reserved for customer-invoices-export-worker</option
          >
          <option value="fra">Frankfurt</option>
        </Select>
      </Field>
    </State>
  </StateGrid>

  <h3 class="mt-4 text-title-3 text-fg">SelectTrigger</h3>
  <StateGrid>
    <State label="Empty"><SelectTrigger placeholder="Pick a region" /></State>
    <State label="Filled"><SelectTrigger prefix="Region" value="Helsinki" /></State>
    <State label="Open"><SelectTrigger value="Helsinki" open aria-expanded="true" /></State>
    <State label="Clearable">
      <SelectTrigger
        placeholder="Any region"
        label="Region: {cleared ?? 'any'}"
        value={cleared}
        onclear={() => (cleared = null)}
      />
    </State>
    <State label="In a field">
      <Field label="Branch" class="w-full">
        <SelectTrigger placeholder="main" value={branch} block onclear={() => (branch = null)} />
      </Field>
    </State>
    <State label="Loading"><SelectTrigger value="Helsinki" loading /></State>
    <State label="Disabled"><SelectTrigger value="Helsinki" disabled /></State>
    <State label="Block"><SelectTrigger value="Helsinki" block /></State>
    <State label="Identifier"><SelectTrigger value="feature/invoices" mono /></State>
    <State label="Long text">
      <div class="w-full" data-allow-clip>
        <SelectTrigger value="feature/customer-invoices-export-with-timezones-and-locales" block />
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <Field label="Location" class="w-full max-w-60">
      <Select value="hel">{@render regions()}</Select>
    </Field>
  {/snippet}
  {#snippet bad()}
    <Field label="Backups" class="w-full max-w-60">
      <Select value="on"><option value="on">On</option><option value="off">Off</option></Select>
    </Field>
  {/snippet}
</ComponentDoc>
