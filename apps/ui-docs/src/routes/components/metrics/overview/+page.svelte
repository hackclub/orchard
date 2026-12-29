<script lang="ts">
  import {
    ActivityMeter,
    CapacityList,
    Card,
    ChartData,
    DeltaChip,
    HeatmapChart,
    MetricGroup,
    MetricPanel,
    Progress,
    Ring,
    Sparkline,
    Stat,
    TimeChart,
    TopList,
    lift
  } from '@orchardlabs/ui';
  import Block from '$lib/Block.svelte';
  import Page from '$lib/Page.svelte';
  import { inSheet } from '$lib/sheet';
  import Dashboard from '../metric-panel/Dashboard.svelte';
  import {
    bytes,
    count,
    cpu,
    errorRate,
    HOUR,
    latency,
    latencyCells,
    ms,
    NOW,
    percent,
    requests
  } from '../samples';

  const sheet = inSheet();
  const START = NOW - 6 * HOUR;
  const halves = (points: ReturnType<typeof cpu>[number]['points']) => ({
    points: points.filter(({ x }) => x >= START),
    previous: points.filter(({ x }) => x < START)
  });
  const processor = cpu().map(({ id, label, points }) => ({ id, label, points }));
  const routes = requests();
  const visits = halves(
    routes[0].points.map(({ x }, i) => ({
      x,
      y: routes.reduce((sum, route) => sum + (route.points[i]?.y ?? 0), 0)
    }))
  );
  const slow = halves(latency()[0].points);
  const failed = halves(errorRate()[0].points);
  const trend = visits.points.filter((_, i) => i % 9 === 0).map(({ y }) => y);

  const paths = routes.map((route) => ({
    id: route.id,
    label: route.id,
    value: halves(route.points).points.reduce((sum, { y }) => sum + (y ?? 0), 0)
  }));
  const services = [
    { id: 'web', label: 'web', value: 488, max: 512 },
    { id: 'worker', label: 'worker', value: 212, max: 512 },
    { id: 'postgres', label: 'postgres', value: 610, max: 1024 }
  ];
  const against = 'previous 6 hours';

  const base = '/components/metrics';
  const choices = [
    { when: 'One number, now', use: 'Stat', href: `${base}/stat`, demo: stat },
    { when: 'Change over time', use: 'Time chart', href: `${base}/time-chart`, demo: line },
    {
      when: 'Change over time, with a title and controls',
      use: 'Metric panel',
      href: `${base}/metric-panel`,
      demo: panel
    },
    {
      when: 'Several charts of one app',
      use: 'Metric group',
      href: `${base}/metric-group`,
      demo: group
    },
    {
      when: 'Shape of a trend, inside a row',
      use: 'Sparkline',
      href: `${base}/sparkline`,
      demo: spark
    },
    {
      when: 'Slow and fast at once',
      use: 'Heatmap chart',
      href: `${base}/heatmap-chart`,
      demo: heat
    },
    { when: 'The largest of many', use: 'Top list', href: `${base}/top-list`, demo: top },
    {
      when: 'How full several things are',
      use: 'Capacity list',
      href: `${base}/capacity-list`,
      demo: full
    },
    { when: 'How full one thing is', use: 'Ring', href: `${base}/ring`, demo: ring },
    { when: 'Work with an end', use: 'Progress', href: `${base}/progress`, demo: work },
    {
      when: 'Work with an end, beside words',
      use: 'Activity meter',
      href: `${base}/activity-meter`,
      demo: meter
    },
    {
      when: 'Better or worse than before',
      use: 'Delta chip',
      href: `${base}/delta-chip`,
      demo: delta
    },
    { when: 'The exact numbers', use: 'Chart data', href: `${base}/chart-data`, demo: numbers }
  ];
</script>

<svelte:head>
  {#if !sheet}<title>Metrics & charts - Orchard Design System</title>{/if}
</svelte:head>

{#snippet stat()}<Stat
    label="Requests"
    {...visits}
    compareLabel={against}
    format={count}
    aggregate="sum"
    better="up"
    chart="none"
  />{/snippet}
{#snippet line()}
  <TimeChart
    label="CPU"
    series={processor}
    from={START}
    to={NOW}
    format={percent}
    height={120}
    legend={false}
  />
{/snippet}
{#snippet panel()}
  <MetricPanel
    title="CPU"
    series={processor.slice(0, 1)}
    from={START}
    to={NOW}
    format={percent}
    height={96}
    modes={[]}
    table={false}
    exports={[]}
  />
{/snippet}
{#snippet group()}
  <MetricGroup label="Storefront" from={START} to={NOW} toolbar={false} columns={1}>
    <TimeChart label="CPU" series={processor.slice(0, 1)} format={percent} height={80} />
    <TimeChart label="Error rate" series={errorRate()} format={percent} height={80} />
  </MetricGroup>
{/snippet}
{#snippet heat()}<HeatmapChart
    cells={latencyCells()}
    label="Latency"
    format={ms}
    height={128}
  />{/snippet}
{#snippet numbers()}<ChartData
    series={processor.slice(0, 2)}
    from={START}
    to={NOW}
    format={percent}
    label="CPU"
    height={128}
  />{/snippet}
{#snippet spark()}<Sparkline values={trend} markers={['last']} />{/snippet}
{#snippet top()}<TopList
    items={paths.slice(0, 3)}
    format={count}
    label="Requests by path"
  />{/snippet}
{#snippet full()}<CapacityList
    items={services.slice(0, 2)}
    format={bytes}
    label="Memory by service"
  />{/snippet}
{#snippet ring()}<Ring
    value={46}
    max={50}
    tone="auto"
    label="Storage"
    detail="46 of 50 GB"
  />{/snippet}
{#snippet work()}<Progress label="Uploading backup" value={64} showValue />{/snippet}
{#snippet meter()}<span class="flex items-center gap-2 text-callout"
    ><ActivityMeter value={0.6} />Building, 3 of 5</span
  >{/snippet}
{#snippet delta()}<DeltaChip value={940} previous={760} better="up" label={against} />{/snippet}

{#snippet totals()}
  <section class="stats" aria-label="Totals">
    <Card>
      <Stat
        label="Requests"
        {...visits}
        compareLabel={against}
        format={count}
        aggregate="sum"
        better="up"
      />
    </Card>
    <Card>
      <Stat
        label="Slowest 5%"
        {...slow}
        compareLabel={against}
        format={ms}
        aggregate="p95"
        better="down"
      />
    </Card>
    <Card>
      <Stat
        label="Error rate"
        {...failed}
        compareLabel={against}
        format={percent}
        aggregate="avg"
        better="down"
      />
    </Card>
  </section>
{/snippet}

{#if sheet}
  {@render totals()}
{:else}
  <Page title="Metrics & charts">
    <Block title="Dashboard">
      <div class="board">
        {@render totals()}
        <Dashboard />
        <div class="lists">
          <Card title="Busiest paths">
            <TopList items={paths.slice(0, 5)} format={count} label="Requests by path" />
          </Card>
          <Card title="Memory by service">
            <CapacityList items={services} format={bytes} label="Memory by service" />
          </Card>
        </div>
      </div>
    </Block>
    <Block title="Choosing a chart">
      <ul class="picks">
        {#each choices as { when, use, href, demo } (use)}
          <li>
            <div>
              <p class="text-body font-medium text-fg">{when}</p>
              <p class="text-callout">
                <a {href} class="inline-block rounded-control" {@attach lift('text')}>{use}</a>
              </p>
            </div>
            {#if demo}<div class="demo">{@render demo()}</div>{/if}
          </li>
        {/each}
      </ul>
    </Block>
  </Page>
{/if}

<style>
  .board,
  .stats,
  .lists {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-card);
  }
  .picks {
    margin: 0;
    padding: 0;
    border-top: 1px solid var(--border-default);
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: center;
    gap: var(--space-3) var(--space-8);
    min-height: 4rem;
    padding: var(--space-4) 0;
    border-bottom: 1px solid var(--border-default);
  }
  a {
    color: var(--text-muted);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  @media (hover: hover) and (pointer: fine) {
    a:hover {
      color: var(--text-default);
    }
  }
  .demo {
    min-width: 0;
  }
  @media (width >= 48rem) {
    .stats {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .lists {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    li {
      grid-template-columns: 17rem minmax(0, 20rem);
    }
  }
</style>
