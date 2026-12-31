<script lang="ts">
	import { apiFetch } from '$lib/stores';
	import { Activity } from '@lucide/svelte';
	import {
		Button,
		EmptyState,
		Skeleton,
		Sparkline,
		StatGroup,
		Widget,
		Icon
	} from '@orchardlabs/ui';
	import TimeChart from '$lib/components/ui/TimeChart.svelte';

	let {
		databaseId,
		observeHref,
		refreshKey = 0
	}: { databaseId: string; observeHref: string; refreshKey?: number } = $props();

	type Point = { x: number; y: number };
	type Series = Record<string, Point[] | undefined>;

	let data = $state<Series | null>(null);
	let failed = $state(false);

	async function load() {
		if (!databaseId) return;
		const end = Date.now();
		const start = end - 60 * 60_000;
		failed = false;
		try {
			const res = await apiFetch(
				`/apiv1/databases/${databaseId}/metrics?start=${start}&end=${end}&step=60000`
			);
			if (!res.ok) throw new Error();
			const body = await res.json();
			data = body?.data ?? {};
		} catch {
			failed = true;
		}
	}

	$effect(() => {
		void databaseId;
		void refreshKey;
		load();
		const timer = setInterval(load, 60_000);
		return () => clearInterval(timer);
	});

	const ROWS = [
		{
			id: 'tps',
			label: 'Transactions',
			format: (v: number) => (v >= 100 ? Math.round(v).toLocaleString() : v.toFixed(1)),
			unit: '/s'
		},
		{ id: 'cacheHit', label: 'Cache hit', format: (v: number) => v.toFixed(1), unit: '%' },
		{
			id: 'connections',
			label: 'Connections',
			format: (v: number) => String(Math.round(v)),
			unit: ''
		},
		{ id: 'cpu', label: 'CPU', format: (v: number) => String(Math.round(v)), unit: 'm' },
		{
			id: 'mem',
			label: 'Memory',
			format: (v: number) => (v >= 1024 ? (v / 1024).toFixed(1) : String(Math.round(v))),
			unit: ''
		}
	] as const;

	const SAMPLE: Series = Object.fromEntries(
		ROWS.map((row) => [row.id, Array.from({ length: 30 }, (_, x) => ({ x, y: 99.5 + (x % 2) }))])
	);

	const rows = $derived(
		ROWS.flatMap((row) => {
			const points = (data ?? SAMPLE)[row.id] ?? [];
			if (!points.length) return [];
			const last = points[points.length - 1].y;
			const unit = row.id === 'mem' ? (last >= 1024 ? 'GB' : 'MB') : row.unit;
			const tone = row.id === 'cacheHit' && last < 90 ? ('warning' as const) : ('neutral' as const);
			return [{ ...row, value: row.format(last), unit, values: points.map((p) => p.y), tone }];
		})
	);

	const CHART = 176;
	const lead = $derived(rows.find((row) => row.id === 'tps'));
	const rest = $derived(rows.filter((row) => row.id !== 'tps'));
	const drawn = $derived(data?.tps ?? []);
</script>

{#snippet details()}
	<Button variant="ghost" size="sm" href={observeHref}>Observe</Button>
{/snippet}

{#snippet list()}
	<ul class="rows">
		{#each rest as row (row.id)}
			<li class="row">
				<span class="label">{row.label}</span>
				<span class="value">{row.value}<span class="unit">{row.unit}</span></span>
				<span class="trend">
					<Sparkline
						values={row.values}
						height={16}
						tone={row.tone}
						label="{row.label} over the last hour"
					/>
				</span>
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet figures(waiting: boolean)}
	<div class="activity">
		{#if lead}
			<StatGroup
				label={lead.label}
				value={lead.value}
				unit={lead.unit}
				size="hero"
				status={waiting ? 'loading' : 'ready'}
				chartHeight={CHART}
			>
				{#snippet chart()}
					{#if drawn.length > 1}
						<TimeChart
							series={[{ id: 'tps', label: 'Per second', points: drawn, tone: 'neutral' }]}
							from={drawn[0].x}
							to={drawn[drawn.length - 1].x}
							formatY={(v) => `${Math.round(v).toLocaleString()}/s`}
							height={CHART}
							label="Transactions over the last hour"
							display="areas"
						/>
					{/if}
				{/snippet}
			</StatGroup>
		{/if}
		{#if waiting}
			<Skeleton>{@render list()}</Skeleton>
		{:else}
			{@render list()}
		{/if}
	</div>
{/snippet}

<Widget title="Activity" meta={details} fill>
	{#if !data && failed}
		<EmptyState kind="error" size="sm" title="Couldn't load activity" onretry={load} />
	{:else if !data}
		<span class="sr-only" role="status">Loading activity</span>
		{@render figures(true)}
	{:else if rows.length}
		{@render figures(false)}
	{:else}
		<EmptyState size="sm" title="No activity in the last hour">
			{#snippet icon()}<Icon icon={Activity} />{/snippet}
		</EmptyState>
	{/if}
</Widget>

<style>
	.activity {
		container: db-activity / inline-size;
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
		min-width: 0;
	}
	.rows {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		column-gap: var(--gap-group);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto 6rem;
		align-items: center;
		column-gap: var(--gap-row);
		min-height: var(--control-sm);
		border-top: var(--hairline) solid var(--border-default);
	}
	@container db-activity (max-width: 30rem) {
		.rows {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.label {
		overflow: hidden;
		font-size: var(--text-callout);
		color: var(--text-muted);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.value {
		font-size: var(--text-callout);
		font-weight: var(--weight-semibold);
		font-variant-numeric: tabular-nums;
		--rond: var(--rond-data);
		color: var(--text-default);
		white-space: nowrap;
	}
	.unit {
		margin-left: 2px;
		font-weight: var(--weight-regular);
		color: var(--text-muted);
	}
	.trend {
		display: block;
		min-width: 0;
	}
</style>
