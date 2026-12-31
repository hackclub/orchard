<script lang="ts">
	import { sharedPart } from '$lib/utils/shared-parts';
	import { lift } from '@orchardlabs/ui/motion';
	import { Box, Database, Timer } from '@lucide/svelte';
	import {
		StatusDot,
		type StatusMeta,
		Sparkline,
		RelativeTime,
		NumberRoll,
		tip,
		Icon
	} from '@orchardlabs/ui';
	import { trafficReading, type Traffic } from '$lib/components/ui/traffic';

	let {
		kind,
		name,
		status,
		href,
		detail = undefined,
		metrics = undefined,
		traffic = undefined,
		updatedAt = undefined
	}: {
		kind: 'deployment' | 'database' | 'job';
		name: string;
		status: StatusMeta;
		href: string;
		detail?: string;
		metrics?: string;
		traffic?: Traffic;
		updatedAt?: string | null;
	} = $props();

	const KIND_ICON = { deployment: Box, database: Database, job: Timer };
	const KindIcon = $derived(KIND_ICON[kind]);
	const loud = $derived(
		status.kind === 'error' || status.kind === 'progress' || status.kind === 'warning'
	);
	let scrub = $state<number | null>(null);
	const reading = $derived(traffic ? trafficReading(traffic, scrub) : null);
</script>

<a class="line" data-entity={name} {href} {@attach lift('row')}>
	<StatusDot meta={status} size={8} />
	<span class="kind" {@attach sharedPart('icon', href)}
		><Icon icon={KindIcon} text="footnote" /></span
	>
	<span class="name" {@attach tip(() => name)} {@attach sharedPart('name', href)}>{name}</span>
	<span
		class={['state', loud && `state--loud status--${status.kind}`]}
		{@attach tip(() => status.label)}>{status.label}</span
	>
	<span class="detail" {@attach tip(() => detail)}>{detail ?? ''}</span>
	<span class="reading">
		{#if traffic}
			<span class="spark"
				><Sparkline
					values={traffic.values}
					height={16}
					tone="neutral"
					interactive
					onscrub={(i) => (scrub = i)}
				/></span
			>
			<span class="num num--traffic" style:min-width="{reading?.width}ch">
				{#if reading?.scrubbing}{reading.text}{:else}<NumberRoll value={traffic.label} />{/if}
			</span>
		{:else if metrics}<span class="num">{metrics}</span>{/if}
	</span>
	<span class="when"
		>{#if updatedAt}<RelativeTime date={updatedAt} />{/if}</span
	>
</a>

<style>
	.line {
		display: flex;
		align-items: center;
		gap: var(--gap-row);
		min-height: var(--row-menu);
		padding: 0 var(--space-3);
		border-radius: var(--radius-control);
		corner-shape: var(--corner-capsule);
		color: var(--text-default);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		text-decoration: none;
		--motion-also: background-color var(--fade-color) var(--curve-out);
	}
	@media (hover: hover) and (pointer: fine) {
		.line:hover {
			--spark-ground: var(--bg-hover);
			background: var(--bg-hover);
		}
	}
	.kind {
		display: flex;
		flex-shrink: 0;
		color: var(--text-faint);
	}
	.name,
	.detail,
	.state,
	.num,
	.when {
		white-space: nowrap;
	}
	.name {
		flex: 0 1 clamp(6rem, 22cqi, 11rem);
		min-width: 3rem;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		font-weight: var(--weight-medium);
	}
	.state {
		flex: 0 0 5.5rem;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.state:not(.state--loud) {
		color: var(--text-muted);
	}
	.state--loud {
		font-weight: var(--weight-semibold);
	}
	.detail {
		flex: 1 1 0;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		color: var(--text-muted);
	}
	.reading {
		display: inline-flex;
		align-items: center;
		justify-content: flex-end;
		gap: var(--gap-related);
		flex: 0 0 7.5rem;
		min-width: 0;
	}
	.spark {
		flex: 0 0 3rem;
	}
	.num,
	.when {
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
		--rond: var(--rond-data);
	}
	.num {
		flex: 1 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		text-align: right;
	}
	.num--traffic {
		display: inline-flex;
		justify-content: flex-end;
	}
	.when {
		flex: 0 0 4.25rem;
		text-align: right;
	}
	@container (max-width: 40rem) {
		.reading {
			display: none;
		}
	}
	@container (max-width: 30rem) {
		.name {
			flex: 1 1 0;
		}
		.state {
			flex: 0 0 auto;
		}
		.detail {
			display: none;
		}
		.when {
			flex-basis: auto;
		}
	}
</style>
