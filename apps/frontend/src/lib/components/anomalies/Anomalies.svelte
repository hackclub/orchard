<script lang="ts">
	import { Icon } from '@orchardlabs/ui';
	import Reveal from '$lib/components/Reveal.svelte';
	import { rowMotion } from '$lib/utils/rows.svelte';
	import { Flame, RotateCcw, ShieldAlert, TriangleAlert, Activity, Database } from '@lucide/svelte';
	import { anomalyAge, type Anomaly, type AnomalyScope } from './anomalies';
	import { anomalyFeed } from './anomaly-feed.svelte';

	let {
		scope,
		hideResource = false,
		extra = [],
		kinds = null
	}: {
		scope: AnomalyScope;
		hideResource?: boolean;
		extra?: Anomaly[];
		kinds?: readonly string[] | null;
	} = $props();

	const feed = anomalyFeed(
		() => scope,
		() => kinds
	);
	const items = $derived(feed.items);
	const loaded = $derived(feed.loaded);

	const icons: Record<string, typeof Flame> = {
		oom: Flame,
		db_oom: Flame,
		crashloop: RotateCcw,
		db_crashing: RotateCcw,
		rollback: RotateCcw,
		apply_failed: ShieldAlert,
		build_failed: ShieldAlert,
		alert: Activity,
		error_spike: TriangleAlert,
		under_replicated: TriangleAlert
	};
	const shown = $derived([
		...items,
		...extra.filter((e) => !items.some((a) => a.resource.id === e.resource.id))
	]);
	const worst = $derived(
		shown.some((a) => a.severity === 'critical' || a.severity === 'error')
			? 'error'
			: (shown[0]?.severity ?? 'warning')
	);

	const moves = rowMotion();
</script>

{#if loaded}
	{#if shown.length > 0}
		<Reveal>
			<section class="anom anom--{worst}" aria-label="Alerts">
				<ul class="anom-list" {@attach moves.reflow}>
					{#each shown as a (a.id)}
						{@const Mark =
							icons[a.kind] ?? (a.resource.kind === 'database' ? Database : TriangleAlert)}
						<li in:moves.arrive out:moves.depart class="anom-row anom-row--{a.severity}">
							<span class="anom-icon"><Icon icon={Mark} text="body" /></span>
							<div class="anom-body">
								<p class="anom-title">
									{#if !hideResource}
										<a class="anom-resource" href={a.href}>{a.resource.name}</a>
										<span class="anom-title-rest"
											>{a.kind === 'alert' ? `· ${a.title}` : a.title}</span
										>
									{:else}
										{a.title.replace(/^[a-z]/, (c) => c.toUpperCase())}
									{/if}
								</p>
								<p class="anom-detail">
									{a.detail}{#if anomalyAge(a.since)}<span class="anom-age">
											· {anomalyAge(a.since)}</span
										>{/if}
								</p>
							</div>
							{#if a.action}
								<a class="anom-action" href={a.action.href}>{a.action.label}</a>
							{/if}
						</li>
					{/each}
				</ul>
			</section>
		</Reveal>
	{/if}
{/if}

<style>
	.anom {
		--anom-tone: var(--status-warning);
		border: 1px solid color-mix(in srgb, var(--anom-tone) 28%, var(--border-default));
		background: color-mix(in srgb, var(--anom-tone) 6%, var(--bg-raised));
		margin-bottom: var(--space-5);
		overflow: hidden;
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
	}
	.anom--error,
	.anom--critical {
		--anom-tone: var(--status-error);
	}
	.anom-list {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.anom-row {
		--row-tone: var(--status-warning);
		display: flex;
		align-items: center;
		gap: var(--gap-row);
		padding: var(--space-3) var(--space-4);
	}
	.anom-row--error,
	.anom-row--critical {
		--row-tone: var(--status-error);
	}
	.anom-row + .anom-row {
		border-top: 1px solid color-mix(in srgb, var(--anom-tone) 14%, var(--border-default));
	}
	.anom-icon {
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: calc(var(--radius-tile) * var(--corner-scale));
		corner-shape: var(--corner);
		flex-shrink: 0;
		color: var(--row-tone);
		background: color-mix(in srgb, var(--row-tone) 12%, transparent);
	}
	.anom-body {
		flex: 1;
		min-width: 0;
	}
	.anom-title {
		margin: 0;
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-weight: var(--weight-semibold);
		color: var(--text-default);
	}
	.anom-resource {
		color: var(--row-tone);
		text-decoration: none;
	}
	@media (hover: hover) and (pointer: fine) {
		.anom-resource:hover {
			text-decoration: underline;
		}
	}
	.anom-title-rest {
		margin-left: var(--space-1);
	}
	.anom-detail {
		margin: 2px 0 0;
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		color: var(--text-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.anom-age {
		color: var(--text-muted);
	}
	.anom-action {
		flex-shrink: 0;
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		font-weight: var(--weight-semibold);
		padding: var(--space-1) var(--space-3);
		border-radius: var(--radius-control);
		corner-shape: var(--corner-capsule);
		border: 1px solid color-mix(in srgb, var(--row-tone) 30%, var(--border-default));
		color: var(--row-tone);
		text-decoration: none;
		background: transparent;
		transition: background-color var(--fade-color) var(--curve-out);
	}
	@media (hover: hover) and (pointer: fine) {
		.anom-action:hover {
			background: color-mix(in srgb, var(--row-tone) 10%, transparent);
		}
	}
</style>
