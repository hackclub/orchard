<script lang="ts">
  import { Field, Switch } from '@orchardlabs/ui';
  import ComponentDoc from '$lib/ComponentDoc.svelte';
  import State from '$lib/State.svelte';
  import StateGrid from '$lib/StateGrid.svelte';
  import { show } from '../pseudo';

  let auto = $state(false);

  const usage = `<script lang="ts">
  import { Switch } from '@orchardlabs/ui';

  let auto = $state(false);
</${'script'}>

<Switch bind:checked={auto} label="Auto deploy" />`;

  const props = [
    { name: 'checked', type: 'boolean', default: 'false', description: 'Bindable.' },
    { name: 'label', type: 'string', description: 'Accessible name. ToggleRow shows it as text.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    { name: 'onchange', type: '(checked: boolean) => void', description: 'Runs after a change.' },
    { name: 'id', type: 'string', description: 'Id of the switch, for a label.' },
    { name: 'tooltip', type: 'string', description: 'Tooltip on hover and focus.' }
  ];
</script>

<ComponentDoc title="Switch" description="Turns one setting on or off right away." {usage} {props}>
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
</ComponentDoc>
