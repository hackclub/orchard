<script lang="ts">
  import type { ChartDisplay } from '@orchardlabs/ui/components/data/types.ts';
  import { Button, TimeChart } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import {
    alone,
    bytes,
    extremes,
    HOUR_AGO,
    huge,
    NOW,
    signed,
    wave,
    WIDE_LIMIT
  } from '../samples';

  const props = [
    {
      name: 'series',
      type: 'ChartSeries[]',
      description:
        'Each has an id, points of { x, y } with x in milliseconds, and can have a label, tone, color or dashed. A null y is a gap.'
    },
    { name: 'from, to', type: 'number', description: 'The range shown, in milliseconds.' },
    {
      name: 'source',
      type: 'string',
      description:
        'Names what the data is about, such as the service or query. Change it together with the data. When it changes, numbers held by a zoom or a pause are dropped.'
    },
    { name: 'label', type: 'string', description: 'What is measured.' },
    { name: 'format', type: '(value: number) => string', description: 'Writes a value.' },
    {
      name: 'display',
      type: "'lines' | 'areas' | 'bars' | 'stacked' | 'stackedAreas'",
      default: "'lines'",
      description: 'Stack only parts of one whole.'
    },
    {
      name: 'height',
      type: 'number',
      default: '200',
      description: 'In pixels, without the legend.'
    },
    {
      name: 'legend',
      type: 'boolean',
      description: 'Names under the chart. On with more than one series.'
    },
    {
      name: 'thresholds',
      type: 'ChartThreshold[]',
      default: '[]',
      description: 'Named limits, with the space above them tinted.'
    },
    {
      name: 'events',
      type: 'ChartEvent[]',
      default: '[]',
      description: 'Moments, such as a deploy.'
    },
    { name: 'bands', type: 'ChartBand[]', default: '[]', description: 'Spans, such as an outage.' },
    {
      name: 'findings',
      type: 'ChartFinding[]',
      default: '[]',
      description: 'Circles a point on a series.'
    },
    {
      name: 'peaks',
      type: 'number',
      default: '0',
      description: 'How many high points of the first series to label.'
    },
    { name: 'integer', type: 'boolean', default: 'false', description: 'Whole steps on the axis.' },
    {
      name: 'sparse',
      type: 'boolean',
      default: 'false',
      description: 'Joins points at any distance, for things that happen now and then.'
    },
    {
      name: 'hover',
      type: 'number | null',
      default: 'null',
      description: 'The time picked. Bind it in several charts to move them together.'
    },
    {
      name: 'emphasis',
      type: 'string | null',
      default: 'null',
      description: 'The series brought forward. Can be bound.'
    },
    {
      name: 'isolated',
      type: 'string | null',
      default: 'null',
      description: 'The only series shown. A click on its name sets it. Can be bound.'
    },
    {
      name: 'hidden',
      type: 'string[]',
      default: '[]',
      description: 'Series switched off. Alt and a click on a name adds one. Can be bound.'
    },
    {
      name: 'compare',
      type: 'ChartCompare | null',
      default: 'null',
      description:
        'An earlier period as dotted lines: { label, offset, series? }. Without series the older points are used.'
    },
    {
      name: 'expected',
      type: 'ChartExpected[]',
      default: '[]',
      description:
        'The usual range of a series. What falls outside is red. expectedRange makes one.'
    },
    {
      name: 'notes, onnote',
      type: 'ChartNote[], (t: number) => void',
      description: 'Notes on the chart, and where to add one.'
    },
    {
      name: 'ranges, range, onrange',
      type: 'ChartRangeOption[], string | null, (from, to, range) => void',
      description: 'Presets above the chart, with zoom controls.'
    },
    {
      name: 'zoomable',
      type: 'boolean',
      description: 'Zooms by itself. On with ranges or inside a Metric group.'
    },
    {
      name: 'drag',
      type: "'zoom' | 'measure'",
      default: "'zoom'",
      description: 'What a drag or two fingers do. Shift does the other. Can be bound.'
    },
    {
      name: 'onzoom',
      type: '(from: number, to: number) => void',
      description: 'Someone dragged over a range.'
    },
    {
      name: 'live, paused',
      type: 'boolean',
      default: 'false',
      description: 'New points slide in, and paused holds the picture still.'
    },
    {
      name: 'seriesCount',
      type: 'number',
      default: '0',
      description: 'How many series to keep room for while they load.'
    },
    {
      name: 'status, onretry, empty',
      type: "'ready' | 'loading' | 'error' | 'reconnecting', () => void, string",
      default: "'ready'",
      description: 'Every state keeps the same size.'
    },
    {
      name: 'renderer',
      type: "'auto' | 'svg' | 'canvas'",
      default: "'auto'",
      description: 'Large data goes to a canvas by itself.'
    }
  ];

  const keys = [
    { keys: ['←', '→'], action: 'Picks the previous or next time' },
    { keys: ['Page up', 'Page down'], action: 'Moves ten times on or back' },
    { keys: ['Home', 'End'], action: 'Picks the first or last time' },
    { keys: ['Shift', '→'], action: 'Measures from the time picked' },
    { keys: ['Enter'], action: 'Zooms to what is measured' },
    { keys: ['+', '-'], action: 'Zooms in or out' },
    { keys: ['Backspace'], action: 'Goes back one zoom' },
    { keys: ['Escape'], action: 'Stops picking' },
    { keys: ['Space'], action: 'On a name in the legend, shows only that series' }
  ];

  const MINUTE = 60_000;
  const range = { from: HOUR_AGO, to: NOW };
  const count = (value: number) => String(Math.round(value));
  const percent = (value: number) => `${Math.round(value)}%`;

  const memory = [
    { id: 'web', label: 'web', points: wave(61, 420, 60, 1) },
    { id: 'worker', label: 'worker', points: wave(61, 210, 40, 4) },
    { id: 'cron', label: 'cron', points: wave(61, 90, 30, 7) }
  ];
  const requests = [
    { id: 'ok', label: '2xx', points: wave(31, 120, 40, 2) },
    { id: 'redirect', label: '3xx', points: wave(31, 40, 16, 5) }
  ];
  const errors = [
    {
      id: 'errors',
      label: 'Errors',
      tone: 'error' as const,
      points: wave(31, 0, 0).map((p, i) => ({ ...p, y: [0, 0, 0, 3, 0, 7, 12, 4][i % 8] }))
    }
  ];
  const broken = [
    {
      id: 'latency',
      label: 'Latency',
      points: wave(61, 80, 20, 3).map((p, i) => (i > 24 && i < 36 ? { ...p, y: null } : p))
    }
  ];
  const cpu = [{ id: 'cpu', label: 'CPU', points: wave(61, 62, 20, 2) }];
  const many = Array.from({ length: 6 }, (_, i) => ({
    id: `pod-${i}`,
    label: `storefront-7f9c-${i}`,
    points: wave(61, 60 + i * 45, 12, i + 1)
  }));

  const crowded = Array.from({ length: 12 }, (_, i) => ({
    id: `job-${i}`,
    label: `storefront-production-eu-west-1-${i}`,
    points: wave(61, 60 + i * 30, 12, i + 1).map((p, at) =>
      (at + i * 5) % 23 < 4 ? { ...p, y: null } : p
    )
  }));
  const single = [{ id: 'web', label: 'web', points: [{ x: NOW - 30 * MINUTE, y: 212 }] }];

  let seed = $state(1);
  const live = $derived([
    { id: 'web', label: 'web', points: wave(31, 300 + seed * 60, 60, seed) },
    { id: 'worker', label: 'worker', points: wave(31, 200, 40, seed + 3) },
    { id: 'cron', label: 'cron', points: wave(31, 90, 30, seed + 6) }
  ]);

  let running = $state(3);

  let zoom = $state.raw(range);
</script>

<ComponentDoc
  title="Time chart"
  {props}
  {keys}
  guide={['Leave a gap where nothing was measured.', 'Draw a missing value as zero.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Lines">
      <TimeChart series={memory} {...range} label="Memory" format={bytes} />
    </State>
    {#each [['areas', 'Areas'], ['stackedAreas', 'Stacked areas'], ['stacked', 'Stacked bars'], ['bars', 'Bars']] as const as [display, name] (display)}
      <State align="fill" label={name}>
        <TimeChart
          series={requests}
          {...range}
          display={display as ChartDisplay}
          label="Requests"
          format={count}
        />
      </State>
    {/each}
    <State align="fill" label="Zeros">
      <TimeChart series={errors} {...range} display="bars" label="Errors" format={count} integer />
    </State>
    <State align="fill" label="Missing values">
      <TimeChart series={broken} {...range} label="Latency" format={(v) => `${count(v)} ms`} />
    </State>
    <State align="fill" label="Limits">
      <TimeChart
        series={cpu}
        {...range}
        label="CPU"
        format={percent}
        thresholds={[
          { value: 75, tone: 'warning', label: 'Busy, 75%' },
          { value: 90, tone: 'error', label: 'Throttled, 90%' }
        ]}
      />
    </State>
    <State align="fill" label="Events, outage and finding">
      <TimeChart
        series={cpu}
        {...range}
        label="CPU"
        format={percent}
        peaks={1}
        events={[
          { t: NOW - 41 * MINUTE, label: 'Deployed 1.8.2', actor: 'marlowe', tone: 'deploy' }
        ]}
        bands={[{ from: NOW - 24 * MINUTE, to: NOW - 17 * MINUTE, label: 'Not responding' }]}
        findings={[{ t: NOW - 8 * MINUTE, seriesId: 'cpu', label: 'Higher than usual' }]}
      />
    </State>
    <State align="fill" label="Drag to zoom">
      <TimeChart
        series={memory.slice(0, 1)}
        {...zoom}
        label="Memory"
        format={bytes}
        onzoom={(from, to) => (zoom = { from, to })}
      />
      <div>
        <Button size="sm" disabled={zoom === range} onclick={() => (zoom = range)}
          >Show the hour</Button
        >
      </div>
    </State>
    <State align="fill" label="Six series">
      <TimeChart series={many} {...range} label="Memory by pod" format={bytes} />
    </State>
    <State align="fill" label="Twelve series with gaps">
      <TimeChart series={crowded} {...range} label="Memory by job" format={bytes} />
    </State>
    <State align="fill" label="New numbers">
      <TimeChart series={live} {...range} label="Memory" format={bytes} />
      <div>
        <Button size="sm" onclick={() => (seed = (seed % 4) + 1)}>Load new numbers</Button>
      </div>
    </State>
    <State align="fill" label="Series come and go">
      <TimeChart series={memory.slice(0, running)} {...range} label="Memory" format={bytes} />
      <div class="flex gap-2">
        <Button size="sm" disabled={running === 1} onclick={() => (running -= 1)}
          >Remove a series</Button
        >
        <Button size="sm" disabled={running === 3} onclick={() => (running += 1)}
          >Add a series</Button
        >
      </div>
    </State>
    <State align="fill" label="One point">
      <TimeChart series={single} {...range} label="Memory" format={bytes} />
    </State>
    <State align="fill" label="Highest and lowest at the ends">
      <TimeChart
        series={extremes}
        {...range}
        label="Load"
        format={count}
        display="areas"
        thresholds={[{ value: 100, label: 'Everything this machine has to give', tone: 'error' }]}
      />
    </State>
    <State align="fill" label="Below zero">
      <TimeChart series={signed} {...range} label="Net change" format={count} />
    </State>
    <State align="fill" label="A limit below the lowest value">
      <TimeChart
        series={signed}
        {...range}
        label="Net change"
        format={count}
        thresholds={[
          { value: -200, label: 'Far below', tone: 'warning' },
          { value: 50, label: 'High', tone: 'error' }
        ]}
      />
    </State>
    <State align="fill" label="A limit with a long, wide name">
      <TimeChart
        series={extremes}
        {...range}
        label="Load"
        format={count}
        thresholds={[{ value: 80, label: WIDE_LIMIT, tone: 'warning' }]}
      />
    </State>
    <State align="fill" label="Bars below zero">
      <TimeChart series={signed} {...range} label="Net change" format={count} display="stacked" />
    </State>
    <State align="fill" label="Long name and huge numbers">
      <TimeChart series={huge} {...range} label="Bytes sent" format={count} legend />
    </State>
    <State align="fill" label="One point at the end">
      <TimeChart series={alone} {...range} label="Load" format={count} />
    </State>
    <State align="fill" label="No points">
      <TimeChart series={[]} {...range} label="Memory" format={bytes} />
    </State>
    <State align="fill" label="Dashed and tones">
      <TimeChart
        series={[
          { ...memory[0], tone: 'accent' },
          { ...memory[1], tone: 'neutral', dashed: true },
          { ...memory[2], tone: 'warning' }
        ]}
        {...range}
        label="Memory"
        format={bytes}
      />
    </State>
    <State align="fill" label="Notes">
      <TimeChart
        series={memory.slice(0, 1)}
        {...range}
        label="Memory"
        format={bytes}
        notes={[
          {
            id: 'rollback',
            t: range.from + (range.to - range.from) * 0.4,
            text: 'Rolled back to the last release after the memory alarm',
            author: 'mira'
          }
        ]}
      />
    </State>
    <State align="fill" label="Loading">
      <TimeChart
        series={[]}
        {...range}
        label="Memory"
        format={bytes}
        status="loading"
        seriesCount={3}
      />
    </State>
    <State align="fill" label="Failed">
      <TimeChart series={[]} {...range} label="Memory" format={bytes} status="error" />
    </State>
    <State align="fill" label="Empty">
      <TimeChart
        series={[]}
        {...range}
        label="Memory"
        format={bytes}
        empty="No memory readings in this range"
      />
    </State>
    <State align="fill" label="Reconnecting">
      <TimeChart series={memory} {...range} label="Memory" format={bytes} status="reconnecting" />
    </State>
  </StateGrid>

  {#snippet good()}
    <TimeChart
      series={broken}
      {...range}
      label="Latency"
      format={(v) => `${count(v)} ms`}
      height={140}
    />
  {/snippet}
  {#snippet bad()}
    <TimeChart
      series={[{ ...broken[0], points: broken[0].points.map((p) => ({ ...p, y: p.y ?? 0 })) }]}
      {...range}
      label="Latency"
      format={(v) => `${count(v)} ms`}
      height={140}
    />
  {/snippet}
</ComponentDoc>
