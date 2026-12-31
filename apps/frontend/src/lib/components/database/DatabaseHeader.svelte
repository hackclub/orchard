<script lang="ts">
	import { page } from '$app/stores';
	import ResourceTile from '$lib/components/patterns/ResourceTile.svelte';
	import { carries } from '$lib/utils/shared-parts';
	import {
		Ellipsis,
		FolderInput,
		Pencil,
		Play,
		Plug,
		RefreshCw,
		Square,
		Trash2
	} from '@lucide/svelte';
	import {
		Button,
		Menu,
		MenuItem,
		MenuSeparator,
		PageHeader,
		StatusBadge,
		resourceStatus
	} from '@orchardlabs/ui';
	import type { DatabaseDetail } from './types';

	let {
		database,
		deleting,
		stopped = false,
		stopping = false,
		starting = false,
		restarting = false,
		onOpenDeleteModal,
		onRename,
		onMove,
		onStop,
		onStart,
		onRestart,
		onConnect = undefined,
		statusOverride,
		placeholder = false
	}: {
		database: DatabaseDetail;
		deleting: boolean;
		stopped?: boolean;
		stopping?: boolean;
		starting?: boolean;
		restarting?: boolean;
		onOpenDeleteModal: () => void;
		onRename?: () => void;
		onMove?: () => void;
		onStop?: () => void;
		onStart?: () => void;
		onRestart?: () => void;
		onConnect?: () => void;
		statusOverride?: string;
		placeholder?: boolean;
	} = $props();

	const status = $derived(resourceStatus(statusOverride ?? database.status));
	const instances = $derived(Math.max(1, database.replicas ?? 1));
	const engine = $derived(database.pgMajor ? `Postgres ${database.pgMajor}` : 'Postgres');
	const measured = $derived(
		database.liveStatus?.volume?.usedBytes != null && !!database.liveStatus.volume.capacityBytes
	);
	const factList = $derived(
		[
			engine,
			database.mode === 'cnpg'
				? `${instances} ${instances === 1 ? 'instance' : 'instances'}`
				: database.mode === 'shared'
					? 'Shared'
					: null,
			!measured && database.storageSize ? `${database.storageSize.replace(/i$/, '')}B disk` : null,
			!measured && database.liveStatus?.size ? `${database.liveStatus.size} of data` : null
		].filter(Boolean) as string[]
	);
</script>

{#snippet identity()}
	<StatusBadge meta={status} />
	<span class="facts facts--row">{factList.join(' · ')}</span>
{/snippet}

{#snippet tools()}
	{#if stopped}
		<Button variant="primary" icon={Play} loading={starting} onclick={onStart}>Start</Button>
	{:else}
		<Button
			variant="secondary"
			icon={RefreshCw}
			loading={restarting}
			disabled={stopping}
			onclick={onRestart}>Restart</Button
		>
		{#if onConnect}
			<Button variant="primary" icon={Plug} onclick={onConnect}>Connect</Button>
		{/if}
	{/if}
	<Menu placement="bottom-end">
		{#snippet trigger(props)}
			<Button {...props} variant="ghost" icon={Ellipsis} label="More actions" />
		{/snippet}
		{#if !stopped && onStop}
			<MenuItem icon={Square} disabled={stopping || restarting} onclick={onStop}>Stop</MenuItem>
		{/if}
		{#if onRename}
			<MenuItem icon={Pencil} onclick={onRename}>Rename</MenuItem>
		{/if}
		{#if onMove}
			<MenuItem icon={FolderInput} onclick={onMove}>Move to project</MenuItem>
		{/if}
		<MenuSeparator />
		<MenuItem icon={Trash2} danger disabled={deleting} onclick={onOpenDeleteModal}>
			Delete database
		</MenuItem>
	</Menu>
{/snippet}

<div class="head" {@attach placeholder ? undefined : carries($page.url.pathname, { name: 'h1' })}>
	<PageHeader title={database.name} badge={identity}>
		{#snippet icon()}
			<ResourceTile kind="database" href={placeholder ? undefined : $page.url.pathname} />
		{/snippet}
		{#snippet meta()}
			<span class="facts facts--below">{factList.join(' · ')}</span>
		{/snippet}
	</PageHeader>
	<div class="tools">{@render tools()}</div>
</div>

<style>
	.head {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: var(--space-3) var(--gap-row);
		min-width: 0;
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--gap-related);
		min-width: 0;
	}
	@container (max-width: 40rem) {
		.head {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.facts {
		min-width: 0;
		overflow: hidden;
		color: var(--text-muted);
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.facts--below {
		display: none;
	}
	@container page-header (max-width: 36rem) {
		.facts--row {
			display: none;
		}
		.facts--below {
			display: block;
		}
	}
</style>
