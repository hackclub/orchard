<script lang="ts">
	import { Activity } from '@lucide/svelte';
	import {
		Button,
		EmptyState,
		NumberRoll,
		Skeleton,
		Sparkline,
		Widget,
		Icon
	} from '@orchardlabs/ui';
	import { apiFetch } from '$lib/stores';

	let {
		deploymentId,
		onopen
	}: {
		deploymentId: string;
		onopen: () => void;
	} = $props();

	const SAMPLE = Array.from({ length: 30 }, (_, i) => 1 + (i % 3));

	let rates = $state<number[] | null>(null);
	let failed = $state(false);
	let scrub = $state<number | null>(null);
	let chartHeight = $state(0);

	async function load(id: string) {
		const end = Date.now();
		try {
			const res = await apiFetch(
				`/apiv1/observe/deployments/${encodeURIComponent(id)}/http-metrics?start=${end - 30 * 60_000}&end=${end}&step=60000`
			);
			if (!res.ok) {
				if (rates === null) failed = true;
				return;
			}
			const body = await res.json();
			rates = ((body?.errorRate ?? []) as { y: number }[]).map((p) => p.y);
			failed = false;
		} catch {
			if (rates === null) failed = true;
		}
	}

	$effect(() => {
		const id = deploymentId;
		if (!id) return;
		load(id);
		const timer = setInterval(() => {
			if (!document.hidden) load(id);
		}, 60_000);
		return () => clearInterval(timer);
	});

	const latest = $derived(rates?.length ? rates[rates.length - 1] : null);
	const shown = $derived(scrub !== null && rates ? rates[scrub] : latest);
	const tone = $derived(
		latest == null ? 'neutral' : latest >= 5 ? 'error' : latest >= 1 ? 'warning' : 'neutral'
	);
</script>

{#snippet headRight()}
	{#if shown != null}<span class="mini mini--{tone}">{shown.toFixed(2)}%</span>{/if}
	<Button variant="ghost" size="sm" onclick={onopen}>All errors</Button>
{/snippet}

{#snippet reading(rates: number[], shown: number)}
	<div class="body body--{tone}">
		<div class="reading">
			<span class="value"
				>{#if scrub === null}<NumberRoll value={shown.toFixed(2)} />{:else}{shown.toFixed(
						2
					)}{/if}%</span
			>
			<span class="of">of requests failed{scrub === null ? ' · last 30 min' : ''}</span>
		</div>
		<div class="chart" bind:clientHeight={chartHeight}>
			{#if chartHeight > 0}
				<Sparkline
					values={rates}
					height={chartHeight}
					{tone}
					label="Error rate over the last 30 minutes"
					interactive
					onscrub={(i) => (scrub = i)}
				/>
			{/if}
		</div>
	</div>
{/snippet}

<Widget title="Error rate" meta={headRight} fill class="errors">
	{#if shown != null && rates}
		{@render reading(rates, shown)}
	{:else if rates}
		<div class="quiet">
			<EmptyState size="sm" title="No requests in the last 30 minutes">
				{#snippet icon()}<Icon icon={Activity} />{/snippet}
			</EmptyState>
		</div>
	{:else if failed}
		<div class="quiet">
			<EmptyState
				size="sm"
				kind="error"
				title="Couldn't load the error rate"
				onretry={() => {
					failed = false;
					load(deploymentId);
				}}
			/>
		</div>
	{:else}
		<span class="sr-only" role="status">Loading error rate</span>
		<Skeleton class="h-full">{@render reading(SAMPLE, 0)}</Skeleton>
	{/if}
</Widget>

<style>
	.quiet {
		display: grid;
		place-items: center;
		height: 100%;
		min-height: 4rem;
	}
	.quiet > :global([data-empty]) {
		padding-block: 0;
	}
	.body {
		display: flex;
		flex-direction: column;
		gap: var(--gap-related);
		height: 100%;
		min-height: 0;
		padding: 0;
	}
	.reading {
		display: flex;
		align-items: baseline;
		gap: var(--gap-related);
	}
	.value {
		display: inline-flex;
		align-items: baseline;
		font-size: var(--text-title-3);
		line-height: var(--lh-title-3);
		font-weight: var(--weight-semibold);
		font-variant-numeric: tabular-nums;
		--rond: var(--rond-data);
		color: var(--text-default);
	}
	.body--warning .value {
		color: var(--status-warning);
	}
	.body--error .value {
		color: var(--status-error);
	}
	.of {
		font-size: var(--text-caption);
		color: var(--text-muted);
	}
	.chart {
		position: relative;
		flex: 1 1 0;
		min-height: 0;
		overflow: hidden;
	}
	.chart > :global(*) {
		position: absolute;
		inset: 0;
	}
	.mini {
		display: none;
		font-size: var(--text-callout);
		font-weight: var(--weight-semibold);
		font-variant-numeric: tabular-nums;
		--rond: var(--rond-data);
		color: var(--text-default);
	}
	.mini--warning {
		color: var(--status-warning);
	}
	.mini--error {
		color: var(--status-error);
	}
	@container errors (max-height: 11rem) {
		.quiet > :global([data-empty] > [aria-hidden]) {
			display: none;
		}
	}
	@container errors (max-height: 7rem) {
		.mini {
			display: inline;
		}
		.reading,
		.quiet {
			display: none;
		}
	}
	@container errors (max-height: 3.5rem) {
		:global(.widget.errors > .fill) {
			display: none;
		}
	}
</style>
