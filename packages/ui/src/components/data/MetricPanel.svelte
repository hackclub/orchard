<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { untrack } from 'svelte';
  import {
    ChartArea,
    ChartBarDecreasing,
    ChartColumn,
    ChartColumnStacked,
    ChartLine,
    Check,
    Copy,
    Ellipsis,
    FileSpreadsheet,
    ImageDown,
    Images,
    Info,
    Layers,
    Link,
    Maximize2,
    MessageSquarePlus,
    Percent,
    Table2,
    TriangleAlert
  } from '@lucide/svelte';
  import { tip } from '../overlays/tip.svelte';
  import Popover from '../overlays/Popover.svelte';
  import Card from '../content/Card.svelte';
  import Skeleton from '../content/Skeleton.svelte';
  import { swap } from '../content/swap.svelte';
  import Button from '../forms/Button.svelte';
  import IconButton from '../forms/IconButton.svelte';
  import Input from '../forms/Input.svelte';
  import SegmentedControl from '../forms/SegmentedControl.svelte';
  import Dropdown from '../overlays/Dropdown.svelte';
  import Menu from '../overlays/Menu.svelte';
  import MenuItem from '../overlays/MenuItem.svelte';
  import { chartTime, isDaily, seriesColor, seriesStats, stepOf, valueAt } from './chart';
  import {
    aggregate as aggregated,
    AGGREGATES,
    aggregateLabel,
    colored,
    compareName,
    compareOffset,
    figureOf,
    fileName,
    OTHER_ID,
    reaches,
    shareOf,
    shifted,
    splitBy,
    tagsOf,
    topSeries,
    toCsv,
    gatheredDrawn,
    reachBack,
    keptDrawn,
    idsOf,
    repeats,
    valuesOf,
    type Drawn,
    covered,
    extentOf,
    totalled,
    unseen,
    within
  } from './chart-data';
  import { chartImage } from './chart-image';
  import { chartLink, Hold, holdCharts, provideChartLink } from './chart-link.svelte';
  import type { ChartLink } from './chart-link.svelte';
  import { appear, onLost, vanish } from './chart-motion.svelte';
  import ChartNotice from './ChartNotice.svelte';
  import { resize } from '../../motion/index';
  import ChartBar from './ChartBar.svelte';
  import ChartData from './ChartData.svelte';
  import { copiesImages, copyImage, copyText, saveBlob, saveText } from './clipboard';
  import DeltaChip from './DeltaChip.svelte';
  import { settleDown, swapIn, swapOut } from './list-motion';
  import MetricExplore from './MetricExplore.svelte';
  import SeriesTable from './SeriesTable.svelte';
  import Sparkline from './Sparkline.svelte';
  import TimeChart from './TimeChart.svelte';
  import TopList from './TopList.svelte';
  import type {
    ChartAggregate,
    ChartSeries,
    MetricExport,
    MetricPanelMode,
    MetricPanelProps,
    SeriesRow
  } from './types';

  let {
    source: identity = undefined,
    title,
    description = undefined,
    series: given,
    from: start = undefined,
    to: end = undefined,
    format: write,
    mode = $bindable('lines'),
    modes = ['lines', 'areas', 'bars', 'top'],
    headline = undefined,
    aggregate = $bindable(undefined),
    aggregates = ['avg', 'p50', 'p95', 'p99', 'max', 'sum', 'rate'],
    better = 'neither',
    combine = undefined,
    split = $bindable(null),
    most = undefined,
    share = $bindable(false),
    hover = $bindable(null),
    height = 168,
    table = true,
    sum = false,
    zeroIsData = false,
    seriesCount = 0,
    empty = 'No data in this range',
    events: marked = [],
    findings = [],
    thresholds = [],
    bands = [],
    expected: usually = [],
    notes = [],
    onnote = undefined,
    compare: comparison = undefined,
    peaks = 0,
    sparse = false,
    zoomable = undefined,
    onzoom = undefined,
    live = false,
    paused = $bindable(false),
    status = 'ready',
    onretry = undefined,
    explore = true,
    exports = ['csv', 'png'],
    link: linkTo = undefined,
    onexport = undefined,
    renderer = 'auto',
    note = undefined,
    class: className = ''
  }: MetricPanelProps = $props();

  const MODES = [
    { value: 'lines', label: 'Lines', icon: ChartLine },
    { value: 'areas', label: 'Areas', icon: ChartArea },
    { value: 'stackedAreas', label: 'Stacked areas', icon: Layers },
    { value: 'bars', label: 'Bars', icon: ChartColumn },
    { value: 'stacked', label: 'Stacked bars', icon: ChartColumnStacked },
    { value: 'top', label: 'Top list', icon: ChartBarDecreasing },
    { value: 'data', label: 'Table', icon: Table2 }
  ];
  const SPLIT_MOST = 5;
  const SPARKS = 48;

  let emphasis = $state<string | null>(null);
  let isolated = $state<string | null>(null);
  let hidden = $state.raw<readonly string[]>([]);
  let comparing = $state<string | null>(null);
  let exploring = $state(false);
  let room = $state(360);
  let anchor = $state<HTMLElement | null>(null);
  let copied = $state<string | null>(null);
  let draft = $state<{ t: number; text: string } | null>(null);
  let copying = 0;

  const outer = chartLink();
  type Shown = { series: readonly ChartSeries[] };
  const stale = (old: Shown, now: Shown) => repeats(valuesOf(old.series), valuesOf(now.series));
  const hold = new Hold(
    () => outer?.paused ?? paused,
    () => ({ series: given, range: extentOf(given, start, end) }),
    { key: () => link.turn, data: ({ series }) => series, stale }
  );
  const source = $derived(hold.current);
  holdCharts();
  const link: ChartLink =
    outer ??
    provideChartLink({
      range: () => source.range ?? undefined,
      hover: () => hover,
      onhover: (t) => (hover = t),
      compare: () => comparing,
      oncompare: (id) => (comparing = id),
      live: () => live,
      paused: () => paused,
      onpause: (next) => (paused = next),
      onzoom: (a, b) => onzoom?.(a, b)
    });

  const reading = new Hold<Drawn>(
    () => zooms && link.reading,
    () => ({ series: source.series, events: marked, expected: usually, against: comparison }),
    {
      key: () => link.turn,
      data: ({ series }) => series,
      stale,
      extend: keptDrawn,
      gather: (seen, now, released) =>
        gatheredDrawn(seen, now, whole, reachBack(comparison, link.compare, whole), released)
    }
  );
  const events = $derived(reading.current.events);
  const expected = $derived(reading.current.expected);
  const against = $derived(reading.current.against);

  $effect.pre(() =>
    link.join(
      () => {
        const { series, range } = source;
        return { range, step: range ? stepOf(series, range.to - range.from, sparse) : 0 };
      },
      () => idsOf(given),
      () => identity
    )
  );

  const at = $derived(link.hover);
  const zooms = $derived(zoomable ?? (!!outer || !onzoom));
  const whole = $derived(link.whole ?? source.range ?? { from: start ?? 0, to: end ?? 1 });
  const from = $derived(zooms ? (link.zoom?.from ?? whole.from) : whole.from);
  const to = $derived(zooms ? (link.zoom?.to ?? whole.to) : whole.to);
  const adds = $derived(
    combine ?? (sum || mode === 'stacked' || mode === 'stackedAreas' ? 'sum' : 'avg')
  );

  const splits = $derived(tagsOf(reading.current.series));
  const tag = $derived(split && splits.includes(split) ? split : null);
  const limit = $derived(most ?? (tag ? SPLIT_MOST : undefined));
  const ranked = $derived.by(() => {
    const parts = tag ? splitBy(reading.current.series, tag, adds) : reading.current.series;
    return limit ? topSeries(parts, limit, { how: adds, from, to }) : parts;
  });
  const shares = $derived(share && ranked.filter((item) => !item.projected).length > 1);
  const series = $derived(shares ? shareOf(ranked) : ranked);
  const format = $derived(shares ? (value: number) => `${Math.round(value)}%` : write);
  const as = $derived<MetricPanelMode>(
    !shares || mode === 'top' || mode === 'data'
      ? mode
      : mode === 'bars' || mode === 'stacked'
        ? 'stacked'
        : 'stackedAreas'
  );

  onLost(
    () => (series.length > 1 ? series.map((item) => item.id) : []),
    (lost) => {
      if (lost(isolated)) isolated = null;
      if (lost(emphasis)) emphasis = isolated;
    }
  );

  const options = $derived(MODES.filter((item) => modes.includes(item.value as MetricPanelMode)));
  const step = $derived(stepOf(series, to - from, sparse));
  const filled = $derived(
    reading.current.series.some((item) =>
      item.points.some((point) => point.y !== null && (zeroIsData || point.y !== 0))
    )
  );
  const listed = $derived(table && filled && mode !== 'top' && mode !== 'data');

  $effect.pre(() => {
    void mode;
    void listed;
    void tag;
    untrack(() => {
      emphasis = isolated = null;
      hidden = [];
    });
  });

  const compared = $derived(
    against === undefined
      ? link.compare
        ? {
            label: compareName(link.compare),
            offset: compareOffset(link.compare, whole.to - whole.from)
          }
        : null
      : against
  );
  const earlier = $derived.by(() => {
    if (!compared) return null;
    const { offset, series: other } = compared;
    if (!other && !tag && !limit && !shares) return compared;
    const room = { from: from - offset - step, to: to - offset + step };
    const parts = (other ?? reading.current.series).map((item) => ({
      ...item,
      points: within(item.points, room.from, room.to)
    }));
    const split = tag ? splitBy(parts, tag, adds) : parts;
    const names = new Set(ranked.map((item) => item.id));
    const rest = split.filter((item) => !names.has(item.id) && !item.projected);
    const folded = [
      ...split.filter((item) => names.has(item.id)),
      ...(rest.length && names.has(OTHER_ID)
        ? [{ id: OTHER_ID, points: totalled(rest, adds) }]
        : [])
    ];
    return { ...compared, series: shares ? shareOf(folded) : folded };
  });

  const books = new Map<string | null, Map<string, string>>();
  const painted = $derived.by(() => {
    const book = books.get(tag) ?? new Map<string, string>();
    books.set(tag, book);
    return colored(series, book).map((item) => ({
      ...item,
      color: seriesColor(item),
      dashed: !!item.dashed
    }));
  });
  const real = $derived(reading.current.series.filter((item) => !item.projected));
  const total = $derived(totalled(real, adds));
  const how = $derived(aggregate ?? (sum ? 'sum' : 'avg'));
  const each = $derived(shares && (how === 'sum' || how === 'rate') ? 'avg' : how);
  const inside = $derived(within(total, from, to));
  const length = $derived(
    zooms && link.zoom ? to - from : Math.max(to - from, covered(inside, step))
  );
  const main = $derived(
    figureOf({ series: real, line: total, how, adds, from, to, at, step, span: length })
  );
  const past = $derived.by(() => {
    if (!compared) return null;
    const { offset, series: other } = compared;
    const measured = other ? other.filter((item) => !item.projected) : real;
    const line = other ? totalled(measured, adds) : total;
    const before = { from: from - offset, to: to - offset };
    const slack = sparse ? (to - from) / 4 : step * 1.5;
    if (at === null && !reaches(line, before.from, before.to, slack)) return null;
    return figureOf({
      series: measured,
      line,
      how,
      adds,
      ...before,
      at: at === null ? null : at - offset,
      step,
      span: length
    });
  });
  const shape = $derived.by(() => {
    if (mode !== 'top' && mode !== 'data') return [];
    const size = Math.max(1, Math.ceil(inside.length / SPARKS));
    return Array.from({ length: Math.ceil(inside.length / size) }, (_, i) =>
      aggregated(inside.slice(i * size, (i + 1) * size), 'avg')
    );
  });

  const rows = $derived.by<SeriesRow[]>(() => {
    const sizes = new Map(
      ranked.map((item) => [item.id, aggregated(within(item.points, from, to), 'sum')])
    );
    const shown = painted
      .filter((item) => !item.projected)
      .map((item) => {
        const points = within(item.points, from, to);
        const stats = seriesStats(points);
        return {
          id: item.id,
          label: item.label ?? item.id,
          color: item.color,
          dashed: item.dashed,
          avg: aggregated(points, each, length),
          min: stats?.min ?? null,
          max: stats?.max ?? null,
          value: at === null ? (stats?.last ?? null) : valueAt(item.points, at, step * 0.75),
          share: sizes.get(item.id) ?? null,
          finding: findings.find((finding) => finding.seriesId === item.id)?.label ?? null
        };
      });
    const all = shown.reduce((sum, row) => sum + (row.share ?? 0), 0);
    return shown.map((row) => ({
      ...row,
      share: all && row.share !== null ? row.share / all : null
    }));
  });
  const valueLabel = $derived(
    at === null ? 'Now' : chartTime(at, to - from, false, isDaily(series))
  );
  const avgLabel = $derived(each === 'avg' ? 'Avg' : aggregateLabel(each));
  const written = $derived(
    draft ? [...notes, { id: 'draft', t: draft.t, text: draft.text || 'New note' }] : notes
  );
  const file = $derived(fileName(title));
  const menued = $derived(!!onnote || exports.length > 0 || !!linkTo);

  function openExplore() {
    room = Math.round(Math.min(440, Math.max(240, window.innerHeight * 0.42)));
    exploring = true;
  }

  function noteAt(t: number) {
    draft = { t, text: draft?.text ?? '' };
  }

  function keep(event: SubmitEvent) {
    event.preventDefault();
    if (!draft?.text.trim()) return;
    onnote?.(draft.t, draft.text.trim());
    draft = null;
  }

  function picture(host: HTMLElement) {
    const away = unseen(
      painted.map((item) => item.id),
      isolated,
      hidden
    );
    return chartImage({
      title,
      series: painted.filter((item) => !away.has(item.id)),
      from,
      to,
      format,
      display: as === 'top' || as === 'data' ? 'lines' : as,
      thresholds: shares ? [] : thresholds,
      integer: sum,
      host
    });
  }

  async function take(kind: MetricExport) {
    if (kind === 'csv') {
      const csv = toCsv(series, from, to);
      if (onexport) return onexport(kind, csv);
      return saveText(csv, `${file}.csv`, 'text/csv');
    }
    if (kind === 'png') {
      const blob = anchor && (await picture(anchor));
      if (!blob) return;
      if (onexport) return onexport(kind, blob);
      return saveBlob(blob, `${file}.png`);
    }
    const url = linkTo?.(from, to);
    if (!url) return;
    if (onexport) return onexport(kind, url);
    confirm('Link copied', await copyText(url));
  }

  function confirm(name: string, done: boolean) {
    if (!done) return;
    copied = name;
    clearTimeout(copying);
    copying = window.setTimeout(() => (copied = null), 1600);
  }

  $effect(() => () => clearTimeout(copying));
</script>

{#snippet modeSwitch()}
  {#if options.length > 1}
    <SegmentedControl
      label="{title} chart"
      size="sm"
      iconOnly
      {options}
      value={mode}
      onchange={(next) => (mode = next as MetricPanelMode)}
    />
  {/if}
{/snippet}

{#snippet more()}
  {#if menued}
    <Menu placement="bottom-end" label="{title} actions">
      {#snippet trigger(attrs)}
        <IconButton
          {...attrs}
          size="sm"
          icon={copied ? Check : Ellipsis}
          label={copied ?? 'More'}
        />
      {/snippet}
      {#if onnote}
        <MenuItem icon={MessageSquarePlus} onclick={() => noteAt(link.measured?.from ?? to)}
          >Add note</MenuItem
        >
      {/if}
      {#if exports.includes('csv')}
        <MenuItem icon={FileSpreadsheet} onclick={() => take('csv')}>Save as CSV</MenuItem>
        <MenuItem
          icon={Copy}
          onclick={async () => confirm('CSV copied', await copyText(toCsv(series, from, to)))}
          >Copy as CSV</MenuItem
        >
      {/if}
      {#if exports.includes('png')}
        <MenuItem icon={ImageDown} onclick={() => take('png')}>Save as image</MenuItem>
        {#if copiesImages()}
          <MenuItem
            icon={Images}
            onclick={async () =>
              anchor && confirm('Image copied', await copyImage(picture(anchor)))}
            >Copy as image</MenuItem
          >
        {/if}
      {/if}
      {#if linkTo}
        <MenuItem icon={Link} onclick={() => take('link')}>Copy link</MenuItem>
      {/if}
    </Menu>
  {/if}
{/snippet}

{#snippet sums()}
  {#if aggregate && aggregates.length > 1}
    <span class="picker">
      <Dropdown
        size="sm"
        ariaLabel="Sum up {title}"
        value={aggregate}
        options={AGGREGATES.filter((item) => aggregates.includes(item.value)).map((item) => ({
          ...item
        }))}
        onchange={(next) => (aggregate = next as ChartAggregate)}
      />
    </span>
  {/if}
{/snippet}

{#snippet divide()}
  {#if splits.length}
    <span class="picker">
      <Dropdown
        size="sm"
        ariaLabel="Split {title}"
        value={tag ?? 'none'}
        options={[
          { value: 'none', label: 'Every series' },
          ...splits.map((name) => ({ value: name, label: `By ${name}` }))
        ]}
        onchange={(next) => (split = next === 'none' ? null : next)}
      />
    </span>
  {/if}
{/snippet}

{#snippet drawing(tall: number, legend: boolean)}
  <TimeChart
    series={painted}
    {from}
    {to}
    {format}
    height={tall}
    label={title}
    display={as === 'top' || as === 'data' ? 'lines' : as}
    {legend}
    bind:hover={() => link.hover, (next) => (hover = next)}
    bind:emphasis={() => emphasis, (next) => (emphasis = next ?? isolated)}
    bind:isolated
    bind:hidden
    {events}
    {findings}
    thresholds={shares ? [] : thresholds}
    {bands}
    expected={shares || tag ? [] : expected}
    notes={written}
    onnote={onnote ? noteAt : undefined}
    placing={!!draft}
    compare={earlier}
    {peaks}
    integer={sum}
    {sparse}
    zoomable={zooms}
    onzoom={outer || !zooms ? onzoom : undefined}
    {status}
    {onretry}
    {renderer}
    {seriesCount}
  />
{/snippet}

{#snippet value()}
  {#if aggregate}
    <div class="figure">
      {#if status === 'loading'}
        <Skeleton height="1.75rem" width="6rem" rounded="var(--radius-row)" />
      {:else}
        <span class="amount" {@attach swap(() => (main === null ? '–' : write(main)))}
          >{main === null ? '–' : write(main)}</span
        >
        <DeltaChip value={main} previous={past} format={write} {better} label={compared?.label} />
        {#if shape.length > 2}
          <span class="spark"
            ><Sparkline values={shape} height={28} tone="accent" label="{title} over time" /></span
          >
        {/if}
      {/if}
    </div>
  {/if}
{/snippet}

{#snippet writing()}
  {#if draft}
    <form class="write" onsubmit={keep} in:appear out:vanish>
      <span class="when">{chartTime(draft.t, to - from)}</span>
      <Input size="sm" label="Note" placeholder="What happened?" bind:value={draft.text} />
      <Button size="sm" type="button" onclick={() => (draft = null)}>Cancel</Button>
      <Button size="sm" type="submit" variant="primary" disabled={!draft.text.trim()}>Add</Button>
    </form>
  {/if}
{/snippet}

{#snippet list(label: string)}
  <SeriesTable
    {rows}
    {format}
    {valueLabel}
    {avgLabel}
    {label}
    shares={exploring && rows.length > 1}
    sortable
    bind:emphasis
    bind:isolated
    bind:hidden
  />
{/snippet}

<div class="panel {className}" bind:this={anchor}>
  <Card {title}>
    {#snippet actions()}
      {#if headline}
        <span class="headline headline--{headline.tone ?? 'neutral'}"
          >{#if headline.tone && headline.tone !== 'neutral'}<Icon
              icon={TriangleAlert}
              text="footnote"
              aria-label={headline.tone === 'error' ? 'Too high' : 'High'}
            />{/if}{headline.value}</span
        >
      {/if}
      {#if description}
        <Popover placement="bottom-end" label="About {title}">
          {#snippet trigger(attrs)}
            <button
              {...attrs}
              type="button"
              class="info"
              aria-label={description}
              {@attach tip(() => description)}
            >
              <Icon icon={Info} size={14} />
            </button>
          {/snippet}
          {#snippet children()}
            <p class="about">{description}</p>
          {/snippet}
        </Popover>
      {/if}
      {@render modeSwitch()}
      {#if explore}
        <IconButton size="sm" icon={Maximize2} label="Open {title}" onclick={openExplore} />
      {/if}
      {@render more()}
    {/snippet}
    <div class="stack" {@attach resize()}>
      {#if aggregate || splits.length}
        <div class="summing">
          {@render value()}
          <div class="tools">{@render sums()}{@render divide()}</div>
        </div>
      {/if}
      <div class="view" style:min-height="{height}px">
        {#if mode === 'top'}
          <div class="ranked" style:height="{height}px" in:swapIn out:swapOut>
            <TopList
              label="{title}, {aggregateLabel(each).toLowerCase()}"
              items={rows.map((row) => ({
                id: row.id,
                label: row.label,
                color: row.color,
                value: row.avg
              }))}
              {format}
              bind:emphasis
            />
          </div>
        {:else if mode === 'data'}
          <div class="numbers numbers--card" in:swapIn out:swapOut>
            <ChartData {series} {from} {to} {format} {height} label={title} />
          </div>
        {:else}
          <div class="drawn" in:swapIn out:swapOut>
            {@render drawing(height, !table && (series.length || seriesCount) > 1)}
            {#if !filled && status !== 'loading' && status !== 'error'}
              <ChartNotice {empty} />
            {/if}
          </div>
        {/if}
      </div>
      {#if !exploring}{@render writing()}{/if}
      {#if listed}
        <div in:swapIn out:swapOut>{@render list(`${title} by series`)}</div>
      {/if}
      {#if table && !series.length && seriesCount && status !== 'error' && mode !== 'top' && mode !== 'data'}
        <div class="waiting" style:--rows={seriesCount} aria-hidden="true">
          {#each { length: seriesCount } as _, row (row)}
            <span class="waiting-row"
              ><Skeleton
                width="{36 + ((row * 17) % 28)}%"
                height="0.75rem"
                rounded="var(--radius-row)"
              /><Skeleton width="2.5rem" height="0.75rem" rounded="var(--radius-row)" /></span
            >
          {/each}
        </div>
      {/if}
      {#if note}<div class="note" {@attach settleDown}>{@render note()}</div>{/if}
    </div>
  </Card>
</div>

{#if explore}
  <MetricExplore bind:open={exploring} {title} card={() => anchor}>
    {#snippet actions()}{@render modeSwitch()}{@render more()}{/snippet}
    {@render value()}
    <ChartBar
      {link}
      label={title}
      ranges={[]}
      from={whole.from}
      to={whole.to}
      comparable={against === undefined}
      zoomable={zooms}
      live={link.live}
      bind:paused={() => link.paused, (next) => (link.paused = next)}
      bind:compare={() => link.compare, (next) => (link.compare = next)}
    >
      {#snippet tools()}
        {@render sums()}
        {@render divide()}
        {#if ranked.length > 1}
          <Button size="sm" icon={Percent} aria-pressed={share} onclick={() => (share = !share)}
            >Share of total</Button
          >
        {/if}
      {/snippet}
    </ChartBar>
    {#if mode === 'top'}
      {@render writing()}
      <TopList
        label="{title}, {aggregateLabel(each).toLowerCase()}"
        items={rows.map((row) => ({
          id: row.id,
          label: row.label,
          color: row.color,
          value: row.avg
        }))}
        {format}
        bind:emphasis
      />
    {:else if mode === 'data'}
      {@render writing()}
      <div class="numbers">
        <ChartData {series} {from} {to} {format} height={room * 1.5} label={title} />
      </div>
    {:else}
      {@render drawing(room, false)}
      {@render writing()}
      {@render list(`${title}, every series`)}
    {/if}
  </MetricExplore>
{/if}

<style>
  .stack {
    container-type: inline-size;
  }
  .panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
  }
  .picker {
    display: flex;
    min-width: 0;
  }
  .summing,
  .figure,
  .tools,
  .write {
    display: flex;
    align-items: center;
    gap: var(--gap-control);
    min-width: 0;
  }
  .summing {
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--gap-control) var(--gap-card);
    min-height: var(--control-sm);
  }
  .figure {
    min-height: 2rem;
  }
  .tools {
    flex-wrap: wrap;
  }
  @container (max-width: 26rem) {
    .tools {
      flex: 1 0 100%;
    }
  }
  .amount {
    color: var(--text-default);
    font-size: var(--text-title-2);
    font-variant-numeric: tabular-nums;
    font-weight: var(--weight-semibold);
    line-height: var(--lh-title-2);
    letter-spacing: var(--track-at-32);
    white-space: nowrap;
    --rond: var(--rond-data);
  }
  .spark {
    width: 7rem;
  }
  .when {
    flex-shrink: 0;
    color: var(--text-muted);
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
  }
  .stack {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--gap-row);
    min-width: 0;
  }
  .stack:global([data-resizing]) {
    overflow: clip;
    overflow-clip-margin: var(--space-2);
  }
  .view {
    position: relative;
    min-width: 0;
  }
  .numbers {
    --data-pad: var(--space-2);
    --data-corner: var(--radius-control-sm);
    margin-inline: calc(var(--space-2) * -1);
  }
  .numbers--card {
    --data-fill: transparent;
  }
  .ranked {
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .waiting {
    --room-head: 1.25rem;
    --room-row: 1.5rem;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    height: calc(var(--room-head) + var(--rows) * var(--room-row));
  }
  @media (pointer: coarse) {
    .waiting {
      --room-head: 2.75rem;
      --room-row: 2.75rem;
    }
  }
  .waiting-row {
    display: flex;
    height: var(--room-row);
    align-items: center;
    justify-content: space-between;
  }
  .info {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--text-faint);
    cursor: pointer;
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .info:hover {
      background: var(--bg-hover);
      color: var(--text-default);
    }
  }
  .info[aria-expanded='true'] {
    color: var(--text-default);
  }
  .info:focus-visible {
    background: var(--bg-hover);
    color: var(--text-default);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  @media (pointer: coarse) {
    .info {
      width: 2.75rem;
      height: 2.75rem;
      margin: -0.5rem;
    }
  }
  .about {
    max-width: 18rem;
    margin: 0;
    color: var(--text-default);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    text-wrap: pretty;
  }
  .headline {
    display: inline-flex;
    align-items: center;
    gap: var(--gap-hint);
    color: var(--text-default);
    transition: color var(--fade-color) var(--curve-out);
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  .headline--warning {
    color: var(--status-warning);
  }
  .headline--error {
    color: var(--status-error);
  }
  .note {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
</style>
