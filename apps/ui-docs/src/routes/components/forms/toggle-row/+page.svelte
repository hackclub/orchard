<script lang="ts">
  import { ToggleRow } from '@orchardlabs/ui';
  import ComponentDoc from '$lib/ComponentDoc.svelte';
  import State from '$lib/State.svelte';
  import { show } from '../pseudo';

  let auto = $state(true);

  const usage = `<script lang="ts">
  import { ToggleRow } from '@orchardlabs/ui';

  let auto = $state(true);
</${'script'}>

<ToggleRow bind:checked={auto} label="Auto deploy" hint="Deploys every push to main" />`;

  const props = [
    { name: 'label', type: 'string', description: 'Required. Names the switch.' },
    { name: 'checked', type: 'boolean', default: 'false', description: 'Bindable.' },
    { name: 'hint', type: 'string | null', default: 'null', description: 'Line under the label.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    { name: 'onchange', type: '() => void', description: 'Runs after a change.' },
    { name: 'tooltip', type: 'string', description: 'Tooltip on hover and focus.' }
  ];
</script>

<ComponentDoc title="Toggle Row" description="A setting with its switch." {usage} {props}>
  <div class="grid gap-4 lg:grid-cols-2">
    <State label="On">
      <ToggleRow
        bind:checked={auto}
        label="Auto deploy"
        hint="Deploys every push to main"
        class="w-full"
      />
    </State>
    <State label="Off, no hint"><ToggleRow label="Auto deploy" class="w-full" /></State>
    <State label="Hover">
      <div class="w-full" {@attach show('hover', '.switch')}>
        <ToggleRow label="Auto deploy" hint="Deploys every push to main" />
      </div>
    </State>
    <State label="Focus">
      <div class="w-full" {@attach show('focus', '.switch')}>
        <ToggleRow label="Auto deploy" hint="Deploys every push to main" />
      </div>
    </State>
    <State label="Disabled">
      <ToggleRow
        checked
        disabled
        label="Auto deploy"
        hint="Connect a repository first"
        class="w-full"
      />
    </State>
    <State label="Long text">
      <ToggleRow
        label="Deploy every push to main without waiting for the nightly export to finish"
        hint="The export starts over if a deployment replaces customer-invoices-export-worker while it runs"
        class="w-full"
      />
    </State>
  </div>
</ComponentDoc>
