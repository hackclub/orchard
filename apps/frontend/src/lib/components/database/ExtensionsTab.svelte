<script lang="ts">
	import { Puzzle } from '@lucide/svelte';
	import {
		Button,
		Card,
		ConfirmDialog,
		EmptyState,
		Skeleton,
		Spinner,
		Switch,
		SearchField,
		SettingsList,
		SettingRow,
		Icon
	} from '@orchardlabs/ui';
	import type { DatabaseDetail, ExtInfo } from './types';

	type Extension = ExtInfo & {
		description?: string;
		requiresPreload?: boolean;
		featured?: boolean;
	};

	let {
		database,
		filteredExtensions,
		preloadedExts,
		extensionsLoading,
		extensionsError = null,
		extensionSearch = $bindable(),
		busyExtension,
		onFetchExtensions,
		onInstallExtension,
		onUninstallExtension
	}: {
		database: DatabaseDetail;
		filteredExtensions: Extension[];
		preloadedExts: string[];
		extensionsLoading: boolean;
		extensionsError?: string | null;
		extensionSearch: string;
		busyExtension: string | null;
		onFetchExtensions: () => void;
		onInstallExtension: (name: string, addToPreload: boolean) => void | Promise<void>;
		onUninstallExtension: (name: string, removeFromPreload: boolean) => void | Promise<void>;
	} = $props();

	const uid = $props.id();
	let searchBox = $state<HTMLElement>();

	const SAMPLE: Extension[] = ['pg_trgm', 'pgcrypto', 'postgis', 'uuid-ossp', 'vector'].map(
		(name) => ({
			name,
			installed: false,
			defaultVersion: '1.6',
			description: 'Functions and operators for this database'
		})
	);

	function clearSearch() {
		extensionSearch = '';
		searchBox?.querySelector('input')?.focus();
	}

	const installedAtFirstSight = new Map<string, boolean>();

	const extensions = $derived.by(() => {
		for (const e of filteredExtensions) {
			if (!installedAtFirstSight.has(e.name)) installedAtFirstSight.set(e.name, e.installed);
		}
		const first = (e: Extension) => (installedAtFirstSight.get(e.name) ? 0 : 1);
		return [...filteredExtensions].sort((a, b) => first(a) - first(b));
	});

	let pending = $state<Record<string, boolean>>({});

	const preloaded = (e: Extension) => preloadedExts.includes(e.name);
	const restartsOnInstall = (e: Extension) => Boolean(e.requiresPreload) && !preloaded(e);
	const restartsOnToggle = (e: Extension) => (e.installed ? preloaded(e) : restartsOnInstall(e));
	const isOn = (e: Extension) => pending[e.name] ?? e.installed;

	const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

	let confirmOpen = $state(false);
	let confirming = $state<Extension | null>(null);

	const confirmCopy = $derived.by(() => {
		const e = confirming;
		if (!e) return { title: '', description: '', label: '', danger: false };
		if (e.installed) {
			return {
				title: `Drop ${e.name}?`,
				description: preloaded(e)
					? 'Columns, indexes and functions that use it are dropped with it, and the database restarts to unload it.'
					: 'Columns, indexes and functions that use it are dropped with it.',
				label: preloaded(e) ? 'Drop and restart' : 'Drop extension',
				danger: true
			};
		}
		return {
			title: `Install ${e.name}?`,
			description: 'It loads at startup, so the database restarts and open connections drop.',
			label: 'Install and restart',
			danger: false
		};
	});

	async function apply(e: Extension, next: boolean) {
		pending = { ...pending, [e.name]: next };
		try {
			if (next) await onInstallExtension(e.name, Boolean(e.requiresPreload));
			else await onUninstallExtension(e.name, preloaded(e));
		} finally {
			const rest = { ...pending };
			delete rest[e.name];
			pending = rest;
		}
	}

	function request(e: Extension, next: boolean) {
		if (next === e.installed) return;
		if (!next || restartsOnInstall(e)) {
			confirming = e;
			confirmOpen = true;
			return;
		}
		apply(e, next);
	}

	function confirmed() {
		const e = confirming;
		if (e) apply(e, !e.installed);
	}
</script>

{#snippet rows(list: Extension[])}
	<div class="ext-list">
		<SettingsList label="Extensions">
			{#each list as ext (ext.name)}
				{@const busy = busyExtension === ext.name || ext.name in pending}
				{@const version = ext.installed ? ext.version : ext.defaultVersion}
				<SettingRow label={ext.name} for="{uid}-{ext.name}">
					{#snippet hint()}
						<span class="ext-meta">
							{#if ext.description}<span>{sentence(ext.description)}</span>{/if}
							{#if version}<span class="ext-version">{version}</span>{/if}
						</span>
						{#if restartsOnToggle(ext)}
							<span class="ext-restart">Loads at startup, restarts the database</span>
						{/if}
					{/snippet}
					<span class="ext-busy" aria-hidden={!busy}>
						{#if busy}<Spinner size={14} label="Working on {ext.name}" />{/if}
					</span>
					<Switch
						id="{uid}-{ext.name}"
						label={ext.name}
						disabled={busy}
						bind:checked={() => isOn(ext), (next) => request(ext, next)}
					/>
				</SettingRow>
			{/each}
		</SettingsList>
	</div>
{/snippet}

<Card title="Extensions">
	{#snippet actions()}
		{#if database.mode === 'cnpg'}
			<div class="ext-search" bind:this={searchBox}>
				<SearchField size="sm" placeholder="Search extensions" bind:value={extensionSearch} />
			</div>
		{/if}
	{/snippet}

	{#if database.mode !== 'cnpg'}
		<EmptyState size="sm" title="Extensions need a dedicated database">
			{#snippet icon()}<Icon icon={Puzzle} />{/snippet}
		</EmptyState>
	{:else if extensionsLoading && filteredExtensions.length === 0}
		<span class="sr-only" role="status">Loading extensions</span>
		<Skeleton>{@render rows(SAMPLE)}</Skeleton>
	{:else if extensionsError}
		<EmptyState
			kind="error"
			size="sm"
			title="Couldn't load extensions"
			description={extensionsError}
			onretry={onFetchExtensions}
		/>
	{:else if filteredExtensions.length === 0}
		{#if extensionSearch.trim()}
			<EmptyState
				kind="filtered"
				size="sm"
				title="No extensions match “{extensionSearch.trim()}”"
				clearLabel="Clear search"
				onclear={clearSearch}
			/>
		{:else}
			<EmptyState size="sm" title="No extensions available">
				{#snippet icon()}<Icon icon={Puzzle} />{/snippet}
				<Button variant="secondary" size="sm" onclick={onFetchExtensions}>Check again</Button>
			</EmptyState>
		{/if}
	{:else}
		{@render rows(extensions)}
	{/if}
</Card>

<ConfirmDialog
	bind:open={confirmOpen}
	title={confirmCopy.title}
	description={confirmCopy.description}
	confirmLabel={confirmCopy.label}
	danger={confirmCopy.danger}
	onconfirm={confirmed}
	oncancel={() => {}}
/>

<style>
	.ext-search {
		width: 15rem;
		margin-right: calc(var(--section-control-shift, 0px) * -1);
	}
	.ext-list :global(.label) {
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-callout);
	}
	.ext-meta {
		display: flex;
		flex-wrap: wrap;
		gap: 0 var(--gap-related);
	}
	.ext-meta > * + *::before {
		content: '·';
		margin-right: var(--space-2);
		color: var(--text-faint);
	}
	.ext-version {
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		color: var(--text-faint);
		font-variant-numeric: tabular-nums;
		--rond: var(--rond-data);
	}
	.ext-restart {
		display: block;
		color: var(--text-faint);
	}
	.ext-busy {
		display: inline-flex;
		justify-content: center;
		width: 1rem;
		color: var(--text-muted);
	}
</style>
