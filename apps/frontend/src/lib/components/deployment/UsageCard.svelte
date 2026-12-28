<script lang="ts">
	import {
		Button,
		Widget,
		Sparkline,
		LoadingBar,
		NumberRoll,
		ProgressTrack,
		morphing
	} from '@orchardlabs/ui';
	import { CircleAlert, TriangleAlert } from 'lucide-svelte';
	import { formatCpu, formatMemory } from '$lib/utils/format';

	const MIB = 1024 * 1024;
	import type { UsageHistory } from './usage-history.svelte';

	let {
		cpu,
		mem,
		cpuLimit,
		memLimit,
		cpuRatio,
		memRatio,
		history,
		onopen
	}: {
		cpu: number | null | undefined;
		mem: number | null | undefined;
		cpuLimit: number | null;
		memLimit: number | null;
		cpuRatio: number | null;
		memRatio: number | null;
		history: UsageHistory;
		onopen: () => void;
	} = $props();

	type Tone = 'neutral' | 'warning' | 'error';

	let scrub = $state<{ id: string; index: number } | null>(null);

	function pressure(ratio: number | null): Tone {
		if (ratio == null) return 'neutral';
		if (ratio >= 0.95) return 'error';
		if (ratio >= 0.85) return 'warning';
		return 'neutral';
	}

	const rows = $derived([
		{
			id: 'cpu',
			label: 'CPU',
			value: formatCpu(cpu ?? 0),
			at: (v: number) => formatCpu(Math.round(v)),
			limitRaw: cpuLimit,
			scale: 1,
			limit: cpuLimit != null ? formatCpu(cpuLimit) : null,
			ratio: cpuRatio,
			tone: pressure(cpuRatio),
			values: history.cpu
		},
		{
			id: 'mem',
			label: 'Memory',
			value: formatMemory(mem ?? 0),
			at: (v: number) => formatMemory(v * MIB),
			limitRaw: memLimit,
			scale: MIB,
			limit: memLimit != null ? formatMemory(memLimit) : null,
			ratio: memRatio,
			tone: pressure(memRatio),
			values: history.mem
		}
	]);
</script>

{#snippet details()}
	<Button variant="ghost" size="sm" onclick={onopen}>Details</Button>
{/snippet}

<Widget title="Usage" meta={details} class="usage-card">
	<ul class="rows">
		{#each rows as row (row.id)}
			{@const point = scrub?.id === row.id ? row.values[scrub.index] : undefined}
			<li class="row">
				<span class="label">{row.label}</span>
				<span class="reading">
					<span class="value"
						>{#if point !== undefined}{row.at(point)}{:else}<NumberRoll
								value={row.value}
							/>{/if}</span
					>
					{#if row.tone !== 'neutral'}
						{@const Mark = row.tone === 'error' ? CircleAlert : TriangleAlert}
						<span class="mark mark--{row.tone}" transition:morphing
							><Mark size={14} strokeWidth={2} aria-hidden="true" /></span
						>
					{/if}
					<span class="share">
						{#if point !== undefined && row.limitRaw}
							{Math.round(((point * row.scale) / row.limitRaw) * 100)}% of {row.limit}
						{:else if row.ratio != null && row.limit}
							{Math.round(Math.min(row.ratio, 9.99) * 100)}% of {row.limit}
						{:else}
							No limit
						{/if}
					</span>
				</span>
				<span class="trend">
					{#if history.loading && row.values.length < 2}
						<span class="trend-wait"
							><LoadingBar label="Loading {row.label.toLowerCase()} history" labelHidden /></span
						>
					{:else}
						<Sparkline
							values={row.values}
							height={28}
							tone={row.tone}
							label="{row.label} over the last 30 minutes"
							interactive
							onscrub={(i) => (scrub = i === null ? null : { id: row.id, index: i })}
						/>
					{/if}
				</span>
				{#if row.ratio != null}
					<span
						class="meter"
						role="meter"
						aria-label="{row.label} used"
						aria-valuemin={0}
						aria-valuemax={100}
						aria-valuenow={Math.round(Math.min(row.ratio, 1) * 100)}
						><ProgressTrack value={row.ratio} tone={row.tone} /></span
					>
				{/if}
			</li>
		{/each}
	</ul>
</Widget>

<style>
	.rows {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 7rem;
		grid-template-areas:
			'label label'
			'reading trend'
			'meter meter';
		align-items: center;
		column-gap: var(--gap-card);
		padding: 0;
	}
	.row + .row {
		margin-top: var(--space-3);
		padding-top: var(--space-3);
		box-shadow: inset 0 1px 0 var(--border-default);
	}
	.label {
		grid-area: label;
		margin-bottom: var(--space-1);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		color: var(--text-muted);
	}
	.reading {
		grid-area: reading;
		display: flex;
		align-items: baseline;
		gap: var(--gap-related);
		min-width: 0;
	}
	.value {
		font-size: var(--text-title-3);
		line-height: var(--lh-title-3);
		font-weight: var(--weight-semibold);
		font-variant-numeric: tabular-nums;
		--rond: var(--rond-data);
		color: var(--text-default);
		white-space: nowrap;
	}
	.share {
		overflow: hidden;
		font-size: var(--text-caption);
		color: var(--text-muted);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.mark {
		display: flex;
		flex-shrink: 0;
		align-self: center;
		margin-inline-end: calc(var(--gap-hint) - var(--gap-related));
	}
	.mark--warning {
		color: var(--status-warning);
	}
	.mark--error {
		color: var(--status-error);
	}
	.trend-wait {
		display: flex;
		align-items: center;
		width: 100%;
	}
	.trend {
		grid-area: trend;
		display: flex;
		align-items: center;
		min-width: 0;
		height: var(--control-sm);
	}
	.trend > :global(*) {
		flex: 1 1 auto;
	}
	.meter {
		display: block;
		grid-area: meter;
		margin-top: var(--space-2);
	}
	@media (max-height: 54rem) and (min-width: 40rem) {
		.row {
			grid-template-columns: 3.75rem minmax(0, 1fr) 6rem;
			grid-template-areas:
				'label reading trend'
				'meter meter meter';
		}
		.label {
			margin: 0;
		}
		.row + .row {
			margin-top: var(--space-2);
			padding-top: var(--space-2);
		}
		.meter {
			margin-top: var(--space-1);
		}
	}
</style>
