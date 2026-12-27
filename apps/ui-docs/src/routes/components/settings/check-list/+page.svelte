<script lang="ts">
  import { CheckList, statusMeta } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'items',
      type: 'CheckItem[]',
      description: 'Each has a label and a status, and can have detail, value, ratio and href.'
    },
    { name: 'label', type: 'string', description: 'Name for screen readers.' }
  ];
  const keys = [
    { keys: ['Tab'], action: 'Moves between linked checks.' },
    { keys: ['Enter'], action: 'Opens the link.' }
  ];

  const checks = [
    {
      id: 'primary',
      label: 'Primary',
      detail: 'shop-1',
      value: 'Ready',
      meta: statusMeta('success', 'Ready')
    },
    {
      id: 'standby',
      label: 'Standby',
      detail: 'shop-2',
      value: '3 s behind',
      meta: statusMeta('warning', 'Behind')
    },
    { id: 'backup', label: 'Backup', value: 'Failed', meta: statusMeta('error', 'Failed') }
  ];
  const metered = [
    {
      id: 'data',
      label: 'Data',
      value: '42 of 100 GB',
      ratio: 0.42,
      meta: statusMeta('success', 'Fine')
    },
    {
      id: 'wal',
      label: 'Log',
      value: '8.6 of 10 GB',
      ratio: 0.86,
      meta: statusMeta('warning', 'Filling up')
    },
    {
      id: 'temp',
      label: 'Temporary',
      value: '5 of 5 GB',
      ratio: 1,
      meta: statusMeta('error', 'Full')
    },
    { id: 'archive', label: 'Archive', value: 'No limit', meta: statusMeta('neutral', 'No limit') }
  ];
</script>

<ComponentDoc
  title="Check list"
  {props}
  {keys}
  guide={['Give the number behind the status.', 'Leave the color to explain itself.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Default"><CheckList label="Health" items={checks} /></State>
    <State align="fill" label="With meters"><CheckList label="Disks" items={metered} /></State>
    <State align="fill" label="Links"
      ><CheckList
        label="Fix these"
        items={checks.map((c) => ({ ...c, href: `#${c.id}` }))}
      /></State
    >
    <State align="fill" label="Checking"
      ><CheckList
        label="Running checks"
        items={[
          {
            id: 'dns',
            label: 'DNS',
            value: 'Checking',
            meta: statusMeta('progress', 'Checking', true)
          },
          {
            id: 'tls',
            label: 'Certificate',
            value: 'Waiting',
            meta: statusMeta('neutral', 'Waiting')
          }
        ]}
      /></State
    >
    <State align="fill" label="Long names"
      ><CheckList
        label="Long checks"
        items={[
          {
            id: 'a',
            label: 'primary-shop-production-eu-west-1-replica-0',
            detail: 'postgres-16.4-bookworm',
            value: '42 ms behind',
            meta: statusMeta('warning', 'Slow')
          }
        ]}
      /></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full max-w-72">
      <CheckList
        label="Good"
        items={[
          {
            id: 'disk',
            label: 'Disk',
            value: '91% full',
            meta: statusMeta('warning', 'Filling up')
          }
        ]}
      />
    </div>{/snippet}
  {#snippet bad()}<div class="w-full max-w-72">
      <CheckList
        label="Bad"
        items={[{ id: 'disk', label: 'Disk', meta: statusMeta('warning', 'Filling up') }]}
      />
    </div>{/snippet}
</ComponentDoc>
