<script lang="ts">
	import { sharedPart } from '$lib/utils/shared-parts';
	import { Box, Database, Globe, Layers, LayoutTemplate, Timer } from '@lucide/svelte';
	import { StatusDot, type StatusMeta, RemoteImg, Icon } from '@orchardlabs/ui';

	let {
		kind,
		image = undefined,
		status = undefined,
		href = undefined
	}: {
		kind: 'deployment' | 'database' | 'job' | 'stack' | 'template' | 'domain';
		image?: string | null;
		status?: StatusMeta;
		href?: string;
	} = $props();

	const KIND_ICON = {
		deployment: Box,
		database: Database,
		job: Timer,
		stack: Layers,
		template: LayoutTemplate,
		domain: Globe
	};
	const KindIcon = $derived(KIND_ICON[kind]);
	let failedSrc = $state<string | null>(null);
	const showImage = $derived(!!image && failedSrc !== image);
</script>

<span class="tile" data-tile {@attach href ? sharedPart('icon', href) : undefined}>
	{#if showImage}
		<RemoteImg src={image} class="tile-img" onerror={() => (failedSrc = image ?? null)} />
	{:else}
		<Icon icon={KindIcon} text="body" />
	{/if}
	{#if status}<span class="dot"><StatusDot meta={status} size={8} /></span>{/if}
</span>

<style>
	.tile {
		position: relative;
		isolation: isolate;
		display: grid;
		flex-shrink: 0;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: calc(var(--radius-tile) * var(--corner-scale));
		corner-shape: var(--corner);
		color: var(--text-muted);
	}
	.tile::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: var(--fill-soft);
		mask: var(--squircle);
	}
	.tile :global(.tile-img) {
		width: 1.25rem;
		height: 1.25rem;
		border-radius: calc(var(--radius-floor) * var(--corner-scale));
		corner-shape: var(--corner);
	}
	.dot {
		position: absolute;
		right: -0.1875rem;
		bottom: -0.1875rem;
		display: flex;
		padding: 2px;
		border-radius: 50%;
		background: var(--bg-surface);
	}
</style>
