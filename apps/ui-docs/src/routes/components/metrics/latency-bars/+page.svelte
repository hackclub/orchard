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
  const slow = [
    {
      id: 'report',
      label: '/api/reports/yearly',
      p50: 4_200,
      p90: 9_800,
      p95: 12_400,
      max: 31_000
    },
    { id: 'import', label: '/api/import', p50: 1_100, p90: 2_600, p95: 3_900, max: 12_000 },
    { id: 'search', label: '/api/search', p50: 240, p90: 610, p95: 990, max: 1_450 },
    { id: 'orders', label: '/api/orders', p50: 180, p90: 420, p95: 610, max: 980 },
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
    <State align="fill" label="Nothing measured">
      <LatencyBars
        items={[{ id: 'idle', label: '/health', p50: 0, p90: 0, p95: 0, max: 0 }]}
        label="Response time by route"
      />
    </State>
    <State align="fill" label="Seconds">
      <LatencyBars items={slow} label="Response time by route" />
    </State>
    <State align="fill" label="Own format">
      <LatencyBars
        items={routes.slice(0, 2)}
        format={(ms) => `${(ms / 1000).toFixed(2)}s`}
        label="Response time by route"
      />
    </State>
    <State align="fill" label="No routes">
      <LatencyBars items={[]} label="Response time by route" />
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
