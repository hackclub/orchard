<script lang="ts">
	import { apiFetch } from '$lib/stores';
	import { Activity } from '@lucide/svelte';
	import {
		Button,
		EmptyState,
		Skeleton,
		Sparkline,
		StatGroup,
		Table,
		TimeChart,
		Widget,
		Icon
	} from '@orchardlabs/ui';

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

	const perSecond = (v: number) => (v >= 100 ? Math.round(v).toLocaleString() : v.toFixed(1));

	const ROWS = [
		{
			id: 'tps',
			label: 'Transactions',
			format: perSecond,
			unit: '/s'
		},
		{ id: 'cacheHit', label: 'Cache hit', format: (v: number) => v.toFixed(1), unit: '%' },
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

	const COLUMNS = [
		{ id: 'label', label: 'Measure', width: 'minmax(max-content, 1fr)' },
		{ id: 'value', label: 'Now', width: 'max-content', align: 'end' as const },
		{ id: 'trend', label: 'Last hour', width: 'minmax(4rem, 12rem)' }
	];
	const CHART = 176;
	const lead = $derived(rows.find((row) => row.id === 'tps'));
	const rest = $derived(rows.filter((row) => row.id !== 'tps'));
	const drawn = $derived(data?.tps ?? []);
</script>

{#snippet details()}
	<Button variant="ghost" size="sm" href={observeHref}>Observe</Button>
{/snippet}

{#snippet list()}
	<Table
		columns={COLUMNS}
		rows={rest}
		rowKey={(row) => row.id}
		label="Other activity in the last hour"
		columnMin="0"
		compact
		inset
	>
		{#snippet cell(row, column)}
			{#if column.id === 'label'}
				<span class="label">{row.label}</span>
			{:else if column.id === 'value'}
				<span class="value">{row.value}<span class="unit">{row.unit}</span></span>
			{:else}
				<span class="trend">
					<Sparkline
						values={row.values}
						height={16}
						tone={row.tone}
						label="{row.label} over the last hour"
					/>
				</span>
			{/if}
		{/snippet}
	</Table>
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
							format={(v: number) => `${perSecond(v)}/s`}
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
		width: 100%;
		min-width: 0;
	}
</style>
