<script lang="ts">
  import { Button, CapacityList } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { bytes } from '../samples';

  const props = [
    {
      name: 'items',
      type: 'CapacityItem[]',
      description:
        'Each has an id, label, value and max, and can have a detail and its own format. A null value or max is not measured.'
    },
    { name: 'format', type: '(value: number) => string', description: 'Writes a value.' },
    { name: 'label', type: 'string', description: 'Accessible name of the list.' },
    { name: 'warning', type: 'number', default: '0.8', description: 'Share that turns amber.' },
    { name: 'error', type: 'number', default: '0.9', description: 'Share that turns red.' },
    { name: 'threshold', type: 'number', description: 'Share to mark with a tick on the bar.' },
    {
      name: 'marker',
      type: 'number',
      description: 'Share to mark with a tick, such as 0.8.'
    },
    {
      name: 'missing',
      type: 'string',
      default: "'Not measured'",
      description: 'Shown when there is no value.'
    }
  ];

  const volumes = [
    { id: 'uploads', label: 'uploads', detail: '/data/uploads', value: 8_300, max: 51_200 },
    { id: 'db', label: 'postgres', detail: '/var/lib/postgresql', value: 17_100, max: 20_480 },
    { id: 'cache', label: 'cache', value: 990, max: 1_024 },
    { id: 'logs', label: 'logs', value: 0, max: 2_048 },
    { id: 'backup', label: 'backups', value: null, max: 20_480 }
  ];
  let fewer = $state(false);
  let used = $state(4_000);
  const filling = $derived([
    { id: 'uploads', label: 'uploads', value: used, max: 20_480 },
    { id: 'cache', label: 'cache', value: 420, max: 1_024 }
  ]);
  const long = [
    {
      id: 'long',
      label: 'storefront-production-eu-west-1-customer-uploads-with-a-very-long-name',
      value: 4_100,
      max: 10_240
    }
  ];
</script>

<ComponentDoc
  title="Capacity list"
  {props}
  guide={['List what is closest to full first.', 'Use it for amounts without a limit.']}
>
  <StateGrid columns={1}>
    <State align="fill" label="Volumes">
      <CapacityList items={volumes} format={bytes} label="Volumes" />
    </State>
    <State align="fill" label="Tick at 80%">
      <CapacityList items={volumes.slice(0, 3)} format={bytes} label="Volumes" marker={0.8} />
    </State>
    <State align="fill" label="Long name">
      <CapacityList items={long} format={bytes} label="Volumes" />
    </State>
    <State align="fill" label="Rows come and go">
      <div class="grid gap-3">
        <CapacityList items={volumes.slice(fewer ? 1 : 0, 3)} format={bytes} label="Volumes" />
        <div>
          <Button size="sm" onclick={() => (fewer = !fewer)}
            >{fewer ? 'Add uploads' : 'Remove uploads'}</Button
          >
        </div>
      </div>
    </State>
    <State align="fill" label="Fills up">
      <div class="grid gap-3">
        <CapacityList items={filling} format={bytes} label="Volumes" />
        <div>
          <Button size="sm" onclick={() => (used = used >= 20_000 ? 4_000 : used + 4_000)}
            >Add 4 GB</Button
          >
        </div>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <CapacityList
      items={[volumes[2], volumes[1], volumes[0]]}
      format={bytes}
      label="Volumes by share used"
    />
  {/snippet}
  {#snippet bad()}
    <CapacityList
      items={volumes.slice(0, 3).map((item) => ({ ...item, max: null }))}
      format={bytes}
      label="Volumes without a limit"
    />
  {/snippet}
</ComponentDoc>
