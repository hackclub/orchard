<script lang="ts">
  import { Field, Input, TagInput } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LONG } from '../samples';

  let none = $state<string[]>([]);
  let codes = $state(['GB', 'DE']);
  let ranges = $state(['10.0.0.0/8']);
  let people = $state(['Alma Reyes']);
  let problem = $state<string | null>(null);
  let refused = $state<string | null>('“kitchen” is not a range like 10.0.0.0/8');
  let many = $state(
    Array.from({ length: 14 }, (_, i) => `station-${String(i + 1).padStart(2, '0')}`)
  );
  let long = $state([LONG, 'receipts']);

  const range = (text: string) =>
    /^\d{1,3}(\.\d{1,3}){3}\/\d{1,2}$/.test(text)
      ? null
      : `“${text}” is not a range like 10.0.0.0/8`;

  const props = [
    { name: 'values', type: 'string[]', description: 'The values. Bindable.' },
    { name: 'label', type: 'string', description: 'Its name for screen readers. Required.' },
    { name: 'placeholder', type: 'string', description: 'Shown while there are no values.' },
    {
      name: 'spaces',
      type: 'boolean',
      default: 'false',
      description: 'Lets a value contain spaces, so only Enter and a comma add it.'
    },
    {
      name: 'normalize',
      type: '(text) => string',
      description: 'Tidies each value before it is added. Trims it by default.'
    },
    {
      name: 'validate',
      type: '(text) => string | null',
      description: 'Says what is wrong with a value, or null when it is fine.'
    },
    {
      name: 'error',
      type: 'string | null',
      description: 'The message from validate, to show under the field. Bindable.'
    },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Turns it off.' },
    { name: 'onchange', type: '(values) => void', description: 'Called when the values change.' }
  ];

  const keys = [
    { keys: ['Enter', ',', 'Space'], action: 'Adds what is typed' },
    { keys: ['Backspace'], action: 'Removes the last value when nothing is typed' },
    { keys: ['Esc'], action: 'Clears what is typed' }
  ];
</script>

<ComponentDoc
  title="Tag input"
  {props}
  {keys}
  guide={['Turn each value into its own tag.', 'Ask for a list split by commas.']}
>
  <StateGrid>
    <State label="Empty" align="fill">
      <TagInput bind:values={none} label="Labels" placeholder="Add a label" />
    </State>
    <State label="Filled, made uppercase" align="fill">
      <TagInput
        bind:values={codes}
        label="Countries"
        normalize={(text) => text.trim().toUpperCase()}
      />
    </State>
    <State label="Values with spaces" align="fill">
      <TagInput bind:values={people} label="Reviewers" spaces />
    </State>
    <State label="Checks each value" align="fill">
      <Field label="Allowed ranges" hint="Paste several at once" error={problem ?? undefined}>
        <TagInput
          bind:values={ranges}
          bind:error={problem}
          label="Allowed ranges"
          validate={range}
        />
      </Field>
    </State>
    <State label="Error" align="fill">
      <Field label="Blocked ranges" error={refused ?? undefined}>
        <TagInput
          values={['10.0.0.0/8']}
          bind:error={refused}
          label="Blocked ranges"
          validate={range}
        />
      </Field>
    </State>
    <State label="Many" align="fill"><TagInput bind:values={many} label="Stations" /></State>
    <State label="Disabled" align="fill">
      <TagInput values={['web', 'kitchen']} label="Locked labels" disabled />
    </State>
    <State label="Long name" align="fill"
      ><div class="w-full min-w-0" data-allow-clip>
        <TagInput bind:values={long} label="Images" />
      </div></State
    >
  </StateGrid>

  {#snippet good()}
    <div class="w-full max-w-60"><TagInput values={['GB', 'DE']} label="Countries" /></div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full max-w-60"><Input value="GB, DE" label="Countries" /></div>
  {/snippet}
</ComponentDoc>
