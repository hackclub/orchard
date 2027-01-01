<script lang="ts">
  import { Checkbox, Dropdown, Field, Input, SegmentedControl, Switch } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import Picker from '../Picker.svelte';

  let name = $state('Storefront');
  const error = $derived(/^[a-z0-9-]+$/.test(name) ? null : 'Use lowercase, numbers, dashes');

  let port = $state('80 80');
  const portInvalid = $derived(!/^\d+$/.test(port));

  let unit = $state('limit');

  let region = $state('hel');
  const regions = [
    { value: 'hel', label: 'Helsinki' },
    { value: 'fra', label: 'Frankfurt' }
  ];

  const providers = [
    { value: 'github', label: 'GitHub' },
    { value: 'gitlab', label: 'GitLab' }
  ];
  const repositories = ['storefront', 'invoices', 'menu-planner'].map((name) => ({
    value: name,
    label: name
  }));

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
    {
      name: 'for',
      type: 'string',
      description: 'Id of the control to label when it sets its own.'
    },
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
      description: 'In a row, gives the control about 60% of the width.'
    },
    {
      name: 'group',
      type: 'boolean',
      default: 'false',
      description: 'Names a set of controls, like checkboxes, that each have a label.'
    },
    {
      name: 'messageAlign',
      type: "'edge' | 'text'",
      description:
        'Lines the hint or error up with the text in the control. Edge keeps it at the left. Stack only.'
    }
  ];
</script>

<ComponentDoc
  title="Field"
  {props}
  guide={['Say how to fix the value.', 'Say only that the value is wrong.']}
>
  <StateGrid columns={2}>
    <State label="Label">
      <Field label="App name" class="w-full"><Input value="storefront" /></Field>
    </State>
    <State label="Hint">
      <Field label="App name" hint="Part of the address" messageAlign="text" class="w-full">
        <Input value="storefront" />
      </Field>
    </State>
    <State label="Error">
      <Field label="App name" hint="Part of the address" {error} messageAlign="text" class="w-full">
        <Input bind:value={name} />
      </Field>
    </State>
    <State label="Date and time">
      <Field label="From" class="w-full">
        <Input type="datetime-local" value="2026-12-24T09:30" />
      </Field>
    </State>
    <State label="Required">
      <Field label="App name" required class="w-full"><Input placeholder="my-app" /></Field>
    </State>
    <State label="Disabled">
      <Field
        label="App name"
        hint="Set when the app was created"
        messageAlign="text"
        class="w-full"
      >
        <Input value="storefront" disabled />
      </Field>
    </State>
    <State label="Checkbox">
      <Field hint="You can change this later" class="w-full">
        <Checkbox label="Deploy pull requests" />
      </Field>
    </State>
  </StateGrid>

  <StateGrid columns={1}>
    <State label="Row">
      <Field layout="row" label="Auto deploy" hint="Deploys every push to main" class="w-full">
        <Switch checked />
      </Field>
    </State>
    <State label="Row, split">
      <Field layout="row" split label="Region" hint="Where the app runs" class="w-full">
        <Dropdown list="control" bind:value={region} options={regions} ariaLabel="Region" />
      </Field>
    </State>
    <State label="Group">
      <Field group label="Deploy" hint="Pick at least one" class="w-full">
        <Checkbox label="Every push to main" checked />
        <Checkbox label="Pull requests" />
      </Field>
    </State>
    <State label="Two controls">
      <Field
        label="Repository"
        error="Pick a repository"
        messageAlign="text"
        required
        class="w-full"
      >
        <div class="flex min-w-0 gap-2">
          <div class="shrink-0">
            <Picker
              name="Git provider"
              options={providers}
              value="github"
              aria-label="Git provider"
            />
          </div>
          <Picker
            name="Repository"
            options={repositories}
            placeholder="Choose a repository"
            block
          />
        </div>
      </Field>
    </State>
    <State label="Two controls, one named by for">
      <Field
        label="CPU"
        hint="Cores for each app"
        for="field-cpu"
        messageAlign="text"
        class="w-full"
      >
        <SegmentedControl
          focusRing="slide"
          label="CPU allowance"
          bind:value={unit}
          options={[
            { value: 'none', label: 'No limit' },
            { value: 'limit', label: 'Limit' }
          ]}
        />
        <Input id="field-cpu" value="2" suffix="cores" />
      </Field>
    </State>
    <State label="Your own input">
      <Field
        label="Port"
        error={portInvalid ? 'Use a number' : null}
        messageAlign="text"
        class="w-full"
      >
        <input
          bind:value={port}
          aria-invalid={portInvalid || undefined}
          inputmode="numeric"
          class="w-full rounded-control-lg border border-edge bg-(--control-fill) px-4 py-2 text-fg aria-invalid:border-error focus-visible:border-transparent!"
        />
      </Field>
    </State>
    <State label="Long text">
      <Field
        label="Address customers open when they pay an invoice from the monthly email"
        error="billing.internal.storefront.example.com already points to another app in this workspace. Remove it there first, or pick a different address."
        messageAlign="text"
        class="w-full"
      >
        <Input value="billing.example.com" />
      </Field>
    </State>
  </StateGrid>

  {#snippet good()}
    <Field
      label="Port"
      error="Use a number from 1 to 65535"
      messageAlign="text"
      class="w-full max-w-60"
    >
      <Input value="80 80" />
    </Field>
  {/snippet}
  {#snippet bad()}
    <Field label="Port" error="Invalid value" messageAlign="text" class="w-full max-w-60">
      <Input value="80 80" />
    </Field>
  {/snippet}
</ComponentDoc>
