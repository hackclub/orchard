<script lang="ts">
  import { Button, TopList } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'items',
      type: 'TopListItem[]',
      description:
        'Each has an id, label and value, and can have a color. Sorted by value; null goes last, without a bar.'
    },
    { name: 'format', type: '(value: number) => string', description: 'Writes a value.' },
    { name: 'label', type: 'string', description: 'Accessible name of the list.' },
    {
      name: 'emphasis',
      type: 'string | null',
      default: 'null',
      description: 'The item brought forward. Bind it to match a chart.'
    }
  ];

  const count = (value: number) => value.toLocaleString('en');
  const paths = [
    { id: 'menu', label: '/menu', value: 18_240 },
    { id: 'orders', label: '/api/orders', value: 9_812 },
    { id: 'cart', label: '/cart', value: 6_430 },
    { id: 'checkout', label: '/checkout', value: 0 },
    { id: 'health', label: '/healthz', value: null }
  ];
  const pods = [
    { id: 'web', label: 'web', value: 62, color: 'var(--blue-7)' },
    { id: 'worker', label: 'worker', value: 41, color: 'var(--hue-pink)' },
    { id: 'cron', label: 'cron', value: 8, color: 'var(--neutral-10)' }
  ];
  let turn = $state(0);
  const moving = $derived(
    paths.slice(0, 4).map((path, i) => ({ ...path, value: 4_000 + ((i + turn) % 4) * 3_100 }))
  );
  let shorter = $state(false);
  const long = [
    {
      id: 'long',
      label: '/api/orders/export?from=2026-01-01&to=2026-12-31&format=csv&timezone=Europe/Lisbon',
      value: 1_204
    },
    { id: 'short', label: '/menu', value: 310 }
  ];
</script>

<ComponentDoc
  title="Top list"
  {props}
  guide={['Show the few that matter.', 'Rank things that are all the same.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Zero and missing">
      <TopList items={paths} format={count} label="Requests by path" />
    </State>
    <State align="fill" label="Colours from a chart">
      <TopList items={pods} format={(value) => `${value}%`} label="CPU by service" emphasis="web" />
    </State>
    <State align="fill" label="Long names">
      <TopList items={long} format={count} label="Requests by path" />
    </State>
    <State align="fill" label="Rows come and go">
      <div class="grid gap-3">
        <TopList items={paths.slice(0, shorter ? 2 : 3)} format={count} label="Requests by path" />
        <div>
          <Button size="sm" onclick={() => (shorter = !shorter)}
            >{shorter ? 'Add /cart' : 'Remove /cart'}</Button
          >
        </div>
      </div>
    </State>
    <State align="fill" label="New numbers">
      <div class="grid gap-3">
        <TopList items={moving} format={count} label="Requests by path" />
        <div><Button size="sm" onclick={() => (turn += 1)}>Load new numbers</Button></div>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <TopList items={paths.slice(0, 3)} format={count} label="Busiest paths" />
  {/snippet}
  {#snippet bad()}
    <TopList
      items={[1, 2, 3, 4].map((n) => ({ id: String(n), label: `replica ${n}`, value: 512 }))}
      format={(value) => `${value} MB`}
      label="Memory limit by replica"
    />
  {/snippet}
</ComponentDoc>
