<script lang="ts">
  import { LatencyBars, TopList } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'items',
      type: 'LatencyRow[]',
      description:
        'Each has an id, label, p50, p90, p95 and max, in milliseconds. The slowest p95 goes first.'
    },
    { name: 'label', type: 'string', description: 'Accessible name of the list.' },
    {
      name: 'format',
      type: '(ms: number) => string',
      description: 'Writes a time. Milliseconds below one second, seconds above it.'
    }
  ];

  const routes = [
    { id: 'orders', label: '/api/orders', p50: 180, p90: 420, p95: 610, max: 980 },
    { id: 'export', label: '/api/orders/export', p50: 64, p90: 130, p95: 190, max: 2_340 },
    { id: 'menu', label: '/menu', p50: 9, p90: 21, p95: 34, max: 72 }
  ];
  const long = [
    {
      id: 'long',
      label: '/api/orders/export?from=2026-01-01&to=2026-12-31&format=csv&timezone=Europe/Lisbon',
      p50: 220,
      p90: 510,
      p95: 740,
      max: 1_900
    },
    routes[2]
  ];
</script>

<ComponentDoc
  title="Latency bars"
  {props}
  guide={['Compare routes that share a scale.', 'Rank single numbers.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Slow, long tail and fast">
      <LatencyBars items={routes} label="Response time by route" />
    </State>
    <State align="fill" label="Long names">
      <LatencyBars items={long} label="Response time by route" />
    </State>
    <State align="fill" label="At 240px">
      <div class="w-60"><LatencyBars items={routes} label="Response time by route" /></div>
    </State>
    <State align="fill" label="One route">
      <LatencyBars items={routes.slice(2)} label="Response time by route" />
    </State>
  </StateGrid>

  {#snippet good()}
    <LatencyBars items={routes.slice(0, 2)} label="Response time by route" />
  {/snippet}
  {#snippet bad()}
    <TopList
      items={routes.map(({ id, label, max }) => ({ id, label, value: max }))}
      format={(value) => `${value} ms`}
      label="Slowest request by route"
    />
  {/snippet}
</ComponentDoc>
