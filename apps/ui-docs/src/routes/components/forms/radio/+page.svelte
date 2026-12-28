<script lang="ts">
  import { Box, Database, Globe } from 'lucide-svelte';
  import { Button, Field, Radio } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { show } from '../pseudo';

  let policy = $state('failure');
  let ringed = $state('failure');
  let kind = $state('web');

  const policies = [
    { value: 'always', label: 'Always' },
    { value: 'failure', label: 'On failure' },
    { value: 'never', label: 'Never' }
  ];
  const kinds = [
    { value: 'web', label: 'Web app', description: 'Gets an address', icon: Globe },
    { value: 'worker', label: 'Worker', description: 'Runs in the background', icon: Box },
    {
      value: 'database',
      label: 'Database',
      description: 'Keeps its data on a volume',
      icon: Database
    }
  ];
  let source = $state('git');
  let sources = $state.raw([
    { value: 'git', label: 'Repository' },
    { value: 'image', label: 'Image', description: 'Runs one you have built' },
    { value: 'upload', label: 'Upload' }
  ]);

  const toned = [
    {
      value: 'web',
      label: 'Web app',
      description: 'Gets an address',
      icon: Globe,
      tone: 'accent' as const
    },
    {
      value: 'worker',
      label: 'Worker',
      description: 'Runs in the background',
      icon: Box,
      tone: 'info' as const
    },
    {
      value: 'database',
      label: 'Database',
      description: 'Keeps its data on a volume',
      icon: Database,
      tone: 'success' as const,
      disabled: true
    }
  ];
  const long = [
    {
      value: 'a',
      label: 'Restart customer-invoices-export-worker whenever it stops, even after a clean exit',
      description: 'Use this for a process that should run at all times, such as a queue consumer',
      meta: 'Recommended'
    },
    { value: 'b', label: 'billing.storefront.example.com/customerinvoicesexportwithtimezones' }
  ];

  const props = [
    {
      name: 'options',
      type: 'RadioOption[]',
      description: 'Required. value and label, plus description, meta, icon, tone, disabled.'
    },
    { name: 'label', type: 'string', description: 'Required. Accessible name of the group.' },
    { name: 'value', type: 'string', default: "''", description: 'Bindable.' },
    { name: 'variant', type: "'list' | 'cards'", default: "'list'", description: 'Layout.' },
    { name: 'columns', type: 'number', description: 'Cards per row, up to 3 by default.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks every option.' },
    { name: 'onchange', type: '(value: string) => void', description: 'Runs after a change.' },
    { name: 'name', type: 'string', description: 'Form field name.' },
    { name: 'extra', type: 'Snippet<[RadioOption]>', description: 'Extra content in each card.' },
    { name: 'tooltip', type: 'string', description: 'Tooltip on hover and focus.' }
  ];

  const keys = [
    { keys: ['↑', '↓'], action: 'Moves to the next option and picks it' },
    { keys: ['Tab'], action: 'Leaves the group' }
  ];
</script>

<ComponentDoc
  title="Radio"
  {props}
  guide={['Start with the safest option chosen.', 'Use a radio for a single on or off choice.']}
  {keys}
>
  <StateGrid>
    <State label="Default">
      <Radio label="Restart policy" options={policies} bind:value={policy} />
    </State>
    <State label="Hover">
      <div class="flex min-w-0" {@attach show('hover', '.native')}>
        <Radio label="Restart policy, hover" options={policies} value="failure" />
      </div>
    </State>
    <State label="Focus">
      <div class="flex min-w-0" {@attach show('focus', `.native[value="${ringed}"]`)}>
        <Radio label="Restart policy, focus" options={policies} bind:value={ringed} />
      </div>
    </State>
    <State label="Disabled">
      <Radio label="Restart policy, disabled" options={policies} value="failure" disabled />
    </State>
    <State label="One option disabled">
      <Radio
        label="Restart policy, one disabled"
        options={policies.map((o) => ({ ...o, disabled: o.value === 'never' }))}
        value="failure"
      />
    </State>
    <State label="Invalid, in a Field with an error">
      <Field label="Restart policy" error="Pick a restart policy">
        <Radio label="Restart policy" options={policies} />
      </Field>
    </State>
    <State label="Long text">
      <div class="min-w-0" data-allow-clip>
        <Radio label="Restart policy, long text" options={long} value="a" />
      </div>
    </State>
  </StateGrid>

  <StateGrid columns={1}>
    <State label="Cards">
      <Radio label="Kind" variant="cards" options={kinds} bind:value={kind} class="w-full" />
    </State>
    <State label="Cards with a tone, one disabled">
      <Radio label="Kind, toned" variant="cards" options={toned} value="worker" class="w-full" />
    </State>
    <State label="Cards that change">
      <div class="grid w-full gap-2">
        <Radio
          label="Source"
          variant="cards"
          columns={3}
          options={sources}
          bind:value={source}
          class="w-full"
        />
        <div class="flex">
          <Button size="sm" onclick={() => (sources = [...sources.slice(1), sources[0]])}
            >Reorder</Button
          >
        </div>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <Radio
      label="Backups"
      value="nightly"
      options={[
        { value: 'nightly', label: 'Every night' },
        { value: 'weekly', label: 'Every week' },
        { value: 'off', label: 'Off' }
      ]}
    />
  {/snippet}
  {#snippet bad()}
    <Radio
      label="Backups"
      value="on"
      options={[
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' }
      ]}
    />
  {/snippet}
</ComponentDoc>
