<script lang="ts">
  import { Dropdown } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Database, Globe, Server } from 'lucide-svelte';

  const plans = [
    { value: 'web', label: 'Web service', description: 'Answers requests on a URL', icon: Globe },
    { value: 'worker', label: 'Worker', description: 'Runs in the background', icon: Server },
    { value: 'database', label: 'Database', description: 'Keeps your data', icon: Database }
  ];
  const branches = ['main', 'staging', 'release/2026-12', 'fix/webhook-retries'].map((name) => ({
    value: name,
    label: name
  }));
  const zones = Array.from({ length: 24 }, (_, i) => ({
    value: String(i),
    label: `${String(i).padStart(2, '0')}:00 UTC`
  }));
  const sizes = [
    { value: 's', label: 'Small' },
    { value: 'm', label: 'Medium' },
    { value: 'l', label: 'Large', disabled: true }
  ];

  let plan = $state('web');
  let branch = $state('main');
  let zone = $state('9');
  let size = $state('');

  const props = [
    { name: 'value', type: 'string', description: 'The chosen value. Bindable.' },
    {
      name: 'options',
      type: 'DropdownOption[]',
      description: 'Value and label, with optional description, icon, mono and disabled.'
    },
    {
      name: 'ariaLabel',
      type: 'string',
      description: 'Name for the button. Or point ariaLabelledby at a visible label.'
    },
    { name: 'placeholder', type: 'string', default: 'Select…', description: 'Shown when empty.' },
    { name: 'onchange', type: '(value) => void', description: 'Called when the choice changes.' },
    {
      name: 'mono',
      type: 'boolean',
      default: 'false',
      description: 'Clearer letters and digits for names and IDs.'
    },
    { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: 'Height.' },
    { name: 'shape', type: "'rounded' | 'capsule'", default: "'rounded'", description: 'Corners.' },
    {
      name: 'list',
      type: "'panel' | 'control'",
      default: "'panel'",
      description: 'Use control to give the list the size and corners of the button.'
    },
    { name: 'loading', type: 'boolean', default: 'false', description: 'Shows a spinner.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Turns it off.' },
    {
      name: 'trigger',
      type: 'Snippet<[props, open, option]>',
      description: 'Replaces the built-in button.'
    }
  ];

  const keys = [
    { keys: ['↑', '↓'], action: 'Opens the list and moves between options' },
    { keys: ['Home', 'End'], action: 'Goes to the first or last option' },
    { keys: ['Enter', 'Space'], action: 'Picks the option' },
    { keys: ['Esc'], action: 'Closes the list' }
  ];
</script>

<ComponentDoc
  title="Dropdown"
  description="Pick one value from a list. Type a letter to jump to a match."
  {props}
  guide={['Name the choice in the placeholder.', 'Leave people guessing what to pick.']}
  {keys}
>
  <StateGrid>
    <State label="Icons and descriptions">
      <Dropdown list="control" bind:value={plan} options={plans} ariaLabel="Type" />
    </State>
    <State label="Nothing chosen, one option off">
      <Dropdown
        list="control"
        bind:value={size}
        options={sizes}
        ariaLabel="Size"
        placeholder="Pick a size"
      />
    </State>
    <State label="Branch and ID names">
      <Dropdown list="control" bind:value={branch} options={branches} ariaLabel="Branch" mono />
    </State>
    <State label="Long list scrolls">
      <Dropdown list="control" bind:value={zone} options={zones} ariaLabel="Backup time" />
    </State>
    <State label="Small">
      <Dropdown
        list="control"
        size="sm"
        bind:value={branch}
        options={branches}
        ariaLabel="Small branch"
      />
    </State>
    <State label="Medium">
      <Dropdown
        list="control"
        size="md"
        bind:value={branch}
        options={branches}
        ariaLabel="Medium branch"
      />
    </State>
    <State label="Large">
      <Dropdown
        list="control"
        size="lg"
        bind:value={branch}
        options={branches}
        ariaLabel="Large branch"
      />
    </State>
    <State label="Capsule">
      <Dropdown
        list="control"
        shape="capsule"
        bind:value={branch}
        options={branches}
        ariaLabel="Capsule branch"
      />
    </State>
    <State label="Loading">
      <Dropdown list="control" options={[]} ariaLabel="Repository" placeholder="Loading" loading />
    </State>
    <State label="Disabled">
      <Dropdown list="control" value="m" options={sizes} ariaLabel="Locked size" disabled />
    </State>
  </StateGrid>

  {#snippet good()}
    <Dropdown list="control" options={sizes} ariaLabel="Size" placeholder="Pick a size" />
  {/snippet}
  {#snippet bad()}
    <Dropdown list="control" options={sizes} ariaLabel="Size" placeholder="Select" />
  {/snippet}
</ComponentDoc>
