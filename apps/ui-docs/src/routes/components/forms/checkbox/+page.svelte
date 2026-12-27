<script lang="ts">
  import { Checkbox, Field } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { show } from '../pseudo';

  let previews = $state(false);

  const props = [
    { name: 'checked', type: 'boolean', default: 'false', description: 'Bindable.' },
    {
      name: 'indeterminate',
      type: 'boolean',
      default: 'false',
      description: 'Bindable. Some of the items are checked.'
    },
    { name: 'label', type: 'string', description: 'Text beside the box.' },
    { name: 'hint', type: 'string', description: 'Line under the label.' },
    {
      name: 'align',
      type: "'center' | 'start'",
      default: "'center'",
      description: 'Where the box sits when the label wraps. Use start for long labels.'
    },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    { name: 'onchange', type: '(checked: boolean) => void', description: 'Runs after a change.' },
    { name: 'id', type: 'string', description: 'Id of the input.' },
    { name: 'name', type: 'string', description: 'Form field name.' },
    { name: 'value', type: 'string', description: 'Form field value.' },
    { name: 'aria-label', type: 'string', description: 'Accessible name when there is no label.' },
    { name: 'tooltip', type: 'string', description: 'Tooltip on hover and focus.' }
  ];

  const keys = [{ keys: ['Space'], action: 'Checks or clears the box' }];
</script>

<ComponentDoc
  title="Checkbox"
  description="Turns options on in a form, or selects rows in a list."
  {props}
  guide={['Say what turns on when it is checked.', 'Word it so that checking turns something off.']}
  {keys}
>
  <StateGrid>
    <State label="Default">
      <Checkbox bind:checked={previews} label="Deploy pull requests" />
    </State>
    <State label="Checked"><Checkbox checked label="Deploy pull requests" /></State>
    <State label="Indeterminate"><Checkbox indeterminate label="All apps" /></State>
    <State label="Hint">
      <Checkbox label="Deploy pull requests" hint="Each one gets its own address" />
    </State>
    <State label="Hover">
      <div class="flex min-w-0" {@attach show('hover', '.native')}>
        <Checkbox label="Deploy pull requests" />
      </div>
    </State>
    <State label="Focus">
      <div class="flex min-w-0" {@attach show('focus', '.native')}>
        <Checkbox label="Deploy pull requests" />
      </div>
    </State>
    <State label="Disabled"><Checkbox disabled label="Deploy pull requests" /></State>
    <State label="Disabled, checked">
      <Checkbox checked disabled label="Deploy pull requests" />
    </State>
    <State label="Invalid, in a Field with an error">
      <Field error="Accept the terms to continue">
        <Checkbox label="I accept the terms" />
      </Field>
    </State>
    <State label="No label"><Checkbox aria-label="Select storefront" /></State>
    <State label="Long label">
      <Checkbox
        align="start"
        label="Deploy every pull request opened against main, including the ones from forks"
        hint="Each one gets its own address and is removed a week after the pull request closes"
      />
    </State>
  </StateGrid>

  {#snippet good()}
    <Checkbox checked label="Email me when a build fails" />
  {/snippet}
  {#snippet bad()}
    <Checkbox checked label="Don't email me when a build fails" />
  {/snippet}
</ComponentDoc>
