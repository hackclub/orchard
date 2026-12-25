<script lang="ts">
  import { Checkbox, Field, Input, Select, Switch } from '@orchardlabs/ui';
  import ComponentDoc from '$lib/ComponentDoc.svelte';
  import State from '$lib/State.svelte';
  import StateGrid from '$lib/StateGrid.svelte';

  let name = $state('Storefront');
  const error = $derived(
    /^[a-z0-9-]+$/.test(name) ? null : 'Use lowercase letters, numbers and dashes'
  );

  const usage = `<script lang="ts">
  import { Field, Input } from '@orchardlabs/ui';

  let name = $state('');
  const error = $derived(
    /^[a-z0-9-]*$/.test(name) ? null : 'Use lowercase letters, numbers and dashes'
  );
</${'script'}>

<Field label="App name" hint="Part of the address" {error} required>
  <Input bind:value={name} />
</Field>`;

  const props = [
    { name: 'children', type: 'Snippet', description: 'Required. The control.' },
    { name: 'label', type: 'string', description: 'Names the control and focuses it on click.' },
    { name: 'hint', type: 'string | Snippet', description: 'Line under the control.' },
    {
      name: 'error',
      type: 'string | null',
      description: 'Replaces the hint, marks the control invalid and is announced.'
    },
    {
      name: 'required',
      type: 'boolean',
      default: 'false',
      description: 'Shows a mark and sets aria-required.'
    },
    { name: 'for', type: 'string', description: 'Id of the control when it sets its own.' },
    {
      name: 'layout',
      type: "'stack' | 'row'",
      default: "'stack'",
      description: 'Row puts the control beside the text.'
    },
    {
      name: 'split',
      type: 'boolean',
      default: 'false',
      description: 'In a row, gives text and control equal space.'
    }
  ];
</script>

<ComponentDoc title="Field" description="Label, hint and error for one control." {usage} {props}>
  <StateGrid>
    <State label="Label">
      <Field label="App name" class="w-full"><Input value="storefront" /></Field>
    </State>
    <State label="Hint">
      <Field label="App name" hint="Part of the address" class="w-full">
        <Input value="storefront" />
      </Field>
    </State>
    <State label="Error">
      <Field label="App name" hint="Part of the address" {error} class="w-full">
        <Input bind:value={name} />
      </Field>
    </State>
    <State label="Required">
      <Field label="App name" required class="w-full"><Input placeholder="my-app" /></Field>
    </State>
    <State label="Disabled">
      <Field label="App name" hint="Set when the app was created" class="w-full">
        <Input value="storefront" disabled />
      </Field>
    </State>
    <State label="Checkbox">
      <Field hint="You can change this later" class="w-full">
        <Checkbox label="Deploy pull requests" />
      </Field>
    </State>
  </StateGrid>

  <div class="mt-4 grid gap-4">
    <State label="Row">
      <Field layout="row" label="Auto deploy" hint="Deploys every push to main" class="w-full">
        <Switch checked />
      </Field>
    </State>
    <State label="Row, split">
      <Field layout="row" split label="Region" hint="Where the app runs" class="w-full">
        <Select value="hel">
          <option value="hel">Helsinki</option>
          <option value="fra">Frankfurt</option>
        </Select>
      </Field>
    </State>
    <State label="Long text">
      <Field
        label="Address customers open when they pay an invoice from the monthly email"
        error="billing.internal.storefront.example.com already points to another app in this workspace. Remove it there first, or pick a different address."
        class="w-full"
      >
        <Input value="billing.example.com" />
      </Field>
    </State>
  </div>
</ComponentDoc>
