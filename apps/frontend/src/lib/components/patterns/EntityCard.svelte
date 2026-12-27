<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Box, Database, Timer } from 'lucide-svelte';
	import { ItemCard, Sparkline, type HoverAction, type StatusMeta } from '@orchardlabs/ui';
	import RelativeTime from '$lib/components/ui/RelativeTime.svelte';
	import { crashShiver } from '$lib/components/ui/cardMotion.svelte';
	import { trafficReading, type Traffic } from '$lib/components/ui/traffic';

	let {
		kind,
		name,
		status,
		href,
		detail = undefined,
		metrics = undefined,
		updatedAt = undefined,
		image = undefined,
		traffic = undefined,
		actions = undefined,
		menu = undefined
	}: {
		kind: 'deployment' | 'database' | 'job';
		name: string;
		status: StatusMeta;
		href: string;
		detail?: string;
		metrics?: string;
		updatedAt?: string | null;
		image?: string | null;
		traffic?: Traffic;
		actions?: HoverAction[];
		menu?: Snippet;
	} = $props();

	const KIND_ICON = { deployment: Box, database: Database, job: Timer };
	let scrub = $state<number | null>(null);
	const value = $derived(traffic ? trafficReading(traffic, scrub).text : metrics);
</script>

{#snippet spark()}
	{#if traffic}
		<Sparkline
			values={traffic.values}
			label="CPU use of {name}"
			height={14}
			interactive
			onscrub={(i) => (scrub = i)}
		/>
	{/if}
{/snippet}
{#snippet when()}<RelativeTime date={updatedAt ?? ''} />{/snippet}

<div class="entity" data-entity={name} {@attach crashShiver(() => status.kind)}>
	<ItemCard
		{name}
		icon={KIND_ICON[kind]}
		{status}
		{href}
		{image}
		{detail}
		{value}
		chart={traffic ? spark : undefined}
		meta={updatedAt ? when : undefined}
		{actions}
		{menu}
	/>
</div>

<style>
	.entity {
		display: grid;
		min-width: 0;
	}
</style>
