<script lang="ts">
  import { Field, Switch } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { show } from '../pseudo';

  let auto = $state(false);

  const props = [
    { name: 'checked', type: 'boolean', default: 'false', description: 'Bindable.' },
    { name: 'label', type: 'string', description: 'Accessible name. ToggleRow shows it as text.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    { name: 'onchange', type: '(checked: boolean) => void', description: 'Runs after a change.' },
    { name: 'id', type: 'string', description: 'Id of the switch, for a label.' },
    { name: 'tooltip', type: 'string', description: 'Tooltip on hover and focus.' }
  ];

  const keys = [{ keys: ['Space'], action: 'Turns the setting on or off' }];
</script>

<ComponentDoc
  title="Switch"
  description="Turns one setting on or off right away."
  {props}
  guide={['Name the thing that turns on.', 'Describe both positions in the label.']}
  {keys}
>
  <StateGrid>
    <State label="Off"><Switch bind:checked={auto} label="Auto deploy" /></State>
    <State label="On"><Switch checked label="Auto deploy" /></State>
    <State label="Hover">
      <div class="flex min-w-0" {@attach show('hover', '.switch')}>
        <Switch label="Auto deploy" />
      </div>
    </State>
    <State label="Focus">
      <div class="flex min-w-0" {@attach show('focus', '.switch')}>
        <Switch label="Auto deploy" />
      </div>
    </State>
    <State label="Disabled"><Switch disabled label="Auto deploy" /></State>
    <State label="Disabled, on"><Switch checked disabled label="Auto deploy" /></State>
    <State label="Invalid, in a Field with an error">
      <Field layout="row" label="Backups" error="Turn on backups first" required class="w-full">
        <Switch />
      </Field>
    </State>
    <State label="Tooltip, on hover">
      <Switch label="Auto deploy" tooltip="Deploys every push to main" />
    </State>
    <State label="Long label">
      <Field
        layout="row"
        label="Deploy every push to main without waiting for the nightly export to finish"
        class="w-full"
      >
        <Switch />
      </Field>
    </State>
  </StateGrid>

  {#snippet good()}
    <Field layout="row" label="Backups" class="w-full max-w-60"><Switch checked /></Field>
  {/snippet}
  {#snippet bad()}
    <Field layout="row" label="Turn backups on or off" class="w-full max-w-60"
      ><Switch checked /></Field
    >
  {/snippet}
</ComponentDoc>
