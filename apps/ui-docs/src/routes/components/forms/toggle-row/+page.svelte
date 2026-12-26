<script lang="ts">
  import { ToggleRow } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { show } from '../pseudo';

  let auto = $state(true);

  const props = [
    { name: 'label', type: 'string', description: 'Required. Names the switch.' },
    { name: 'checked', type: 'boolean', default: 'false', description: 'Bindable.' },
    { name: 'hint', type: 'string | null', default: 'null', description: 'Line under the label.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    { name: 'onchange', type: '() => void', description: 'Runs after a change.' },
    { name: 'tooltip', type: 'string', description: 'Tooltip on hover and focus.' }
  ];

  const keys = [{ keys: ['Space'], action: 'Turns the setting on or off' }];
</script>

<ComponentDoc
  title="Toggle row"
  description="A setting with its switch."
  {props}
  guide={['Say what the setting does in the hint.', 'Repeat the label in the hint.']}
  {keys}
>
  <StateGrid columns={2}>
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
  </StateGrid>

  {#snippet good()}
    <ToggleRow checked label="Auto deploy" hint="Deploys every push to main" class="w-full" />
  {/snippet}
  {#snippet bad()}
    <ToggleRow checked label="Auto deploy" hint="Turns auto deploy on" class="w-full" />
  {/snippet}
</ComponentDoc>
