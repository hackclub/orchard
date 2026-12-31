<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { Activity, MoreHorizontal, Plus, Power, Server, Star, Trash2 } from '@lucide/svelte';
	import { toasts } from '$lib/stores';
	import {
		CellFacts,
		ItemLabel,
		Badge,
		Button,
		Card,
		clusterStatus,
		Menu,
		MenuItem,
		MenuSeparator,
		StatusBadge,
		Table,
		type TableColumn,
		RelativeTime,
		Swap,
		EmptyState,
		Icon
	} from '@orchardlabs/ui';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';
	import ConnectClusterModal from '$lib/components/admin/ConnectClusterModal.svelte';
	import {
		clusterAction,
		deleteCluster,
		failureText,
		fetchClusters,
		type ClusterAction
	} from '$lib/components/admin/clusters-api';
	import { plural, type ClusterView } from '$lib/components/admin/clusters';

	const COLUMNS: TableColumn<ClusterView>[] = [
		{ id: 'cluster', label: 'Cluster', width: 'minmax(0, 1fr)' },
		{ id: 'status', label: 'Status', width: '8.5rem' },
		{ id: 'version', label: 'Kubernetes', width: '6.5rem', from: 'lg' },
		{ id: 'orgs', label: 'Orgs', numeric: true, from: 'md' },
		{ id: 'environments', label: 'Environments', numeric: true, from: 'lg' },
		{ id: 'nodes', label: 'Nodes', numeric: true, from: 'md' },
		{ id: 'seen', label: 'Last seen', width: '6rem', from: 'lg' },
		{ id: 'actions', width: '3.5rem', align: 'end' }
	];

	const POLL_MS = 3000;

	const SAMPLE: ClusterView[] = ['Home', 'Europe', 'Builds'].map((name) => ({
		id: `sample-${name.toLowerCase()}`,
		name,
		isDefault: false,
		isHome: false,
		auth: 'kubeconfig',
		apiServer: null,
		status: 'ready',
		statusMessage: null,
		kubernetesVersion: 'v1.33.1',
		lastSeenAt: new Date().toISOString(),
		settings: {},
		counts: { organizations: 4, environments: 24, nodes: 3 }
	}));

	let clusters = $state<ClusterView[]>([]);
	let loaded = $state(false);
	let loadError = $state<string | null>(null);
	let busy = $state<string | null>(null);

	let connectOpen = $state(false);
	let deleting = $state<ClusterView | null>(null);
	let deleteOpen = $state(false);

	const view = $derived(loaded && loadError ? 'error' : 'rows');
	const anyConnecting = $derived(clusters.some((c) => c.status === 'connecting'));

	const summary = $derived.by(() => {
		if (view === 'error') return undefined;
		if (!loaded) return '\u00a0';
		const down = clusters.filter((c) => c.status === 'unreachable' || c.status === 'mismatch');
		const count = plural(clusters.length, 'cluster');
		return down.length ? `${count}, ${down.length} unreachable` : count;
	});

	async function load() {
		try {
			clusters = await fetchClusters();
			loadError = null;
		} catch (e) {
			const message = failureText(e, "Couldn't load clusters");
			if (loaded && !loadError)
				toasts.add({ title: "Couldn't load clusters", description: message, color: 'error' });
			else loadError = message;
		} finally {
			loaded = true;
		}
	}

	async function poll() {
		try {
			clusters = await fetchClusters();
		} catch {
			return;
		}
	}

	function retry() {
		loaded = false;
		loadError = null;
		load();
	}

	function replace(next: ClusterView) {
		clusters = clusters.map((c) =>
			c.id === next.id ? next : next.isDefault ? { ...c, isDefault: false } : c
		);
	}

	const RESULTS: Record<ClusterAction, (c: ClusterView) => string> = {
		default: (c) => `New orgs go to ${c.name}`,
		disable: (c) => `${c.name} disabled`,
		enable: (c) => `${c.name} enabled`,
		test: (c) => (c.status === 'ready' ? `${c.name} is reachable` : `${c.name} is ${c.status}`)
	};

	async function run(cluster: ClusterView, action: ClusterAction) {
		busy = cluster.id;
		try {
			const next = await clusterAction(cluster.id, action);
			replace(next);
			const failed = action === 'test' && next.status !== 'ready';
			toasts.add({
				title: RESULTS[action](next),
				description: failed ? (next.statusMessage ?? undefined) : undefined,
				color: failed ? 'error' : 'success'
			});
		} catch (e) {
			toasts.add({ title: failureText(e, 'Request failed'), color: 'error' });
		} finally {
			busy = null;
		}
	}

	function askDelete(cluster: ClusterView) {
		deleting = cluster;
		deleteOpen = true;
	}

	async function confirmDelete() {
		const target = deleting;
		if (!target) return;
		try {
			await deleteCluster(target.id);
			clusters = clusters.filter((c) => c.id !== target.id);
			toasts.add({ title: `${target.name} removed`, color: 'success' });
		} catch (e) {
			toasts.add({
				title: `Couldn't delete ${target.name}`,
				description: failureText(e, 'Request failed'),
				color: 'error'
			});
		}
	}

	function connected(cluster: ClusterView) {
		clusters = [...clusters, cluster];
		goto(`/admin/clusters/${encodeURIComponent(cluster.id)}`);
	}

	$effect(() => {
		if (!anyConnecting) return;
		const timer = setInterval(poll, POLL_MS);
		return () => clearInterval(timer);
	});

	onMount(load);
</script>

<Card title="Clusters" description={summary} flush>
	{#snippet actions()}
		{#if view === 'rows'}
			<Button
				variant="primary"
				size="sm"
				icon={Plus}
				disabled={!loaded}
				onclick={() => (connectOpen = true)}
			>
				Connect cluster
			</Button>
		{/if}
	{/snippet}

	<Swap key={view}>
		{#if view === 'error'}
			<EmptyState
				kind="error"
				size="sm"
				title="Couldn't load clusters"
				description={loadError ?? undefined}
				onretry={retry}
			/>
		{:else}
			<Table
				columnMin="0"
				columns={COLUMNS}
				rows={clusters}
				loading={!loaded}
				sample={SAMPLE}
				rowKey={(c) => c.id}
				rowHref={(c) => `/admin/clusters/${encodeURIComponent(c.id)}`}
				rowLabel={(c) => `Open ${c.name}`}
				inset={false}
				label="Clusters"
			>
				{#snippet cell(c, col)}
					{#if col.id === 'cluster'}
						<CellFacts
							facts={[
								{ text: c.kubernetesVersion, until: 'lg' },
								plural(c.counts.organizations, 'org'),
								{ text: plural(c.counts.environments, 'environment'), until: 'lg' },
								plural(c.counts.nodes, 'node'),
								{ text: 'seen', date: c.lastSeenAt, until: 'lg' }
							]}
							><span class="name">
								<ItemLabel title={c.name} detail={c.id} />
								{#if c.isDefault}<Badge tone="accent">New orgs</Badge>{/if}
							</span></CellFacts
						>
					{:else if col.id === 'status'}
						<StatusBadge meta={clusterStatus(c.status)} variant="plain" />
					{:else if col.id === 'version'}
						<span class="muted ident">{c.kubernetesVersion ?? ''}</span>
					{:else if col.id === 'orgs'}
						{c.counts.organizations.toLocaleString()}
					{:else if col.id === 'environments'}
						{c.counts.environments.toLocaleString()}
					{:else if col.id === 'nodes'}
						{c.counts.nodes.toLocaleString()}
					{:else if col.id === 'seen'}
						<span class="muted"><RelativeTime date={c.lastSeenAt} /></span>
					{:else if col.id === 'actions'}
						<Menu>
							{#snippet trigger(attrs)}
								<Button
									{...attrs}
									variant="ghost"
									size="sm"
									icon={MoreHorizontal}
									loading={busy === c.id}
									label="More for {c.name}"
								/>
							{/snippet}
							<MenuItem icon={Activity} onclick={() => run(c, 'test')}>Test connection</MenuItem>
							{#if !c.isDefault}
								<MenuItem
									icon={Star}
									disabled={c.status !== 'ready'}
									onclick={() => run(c, 'default')}
								>
									Put new orgs here
								</MenuItem>
							{/if}
							{#if !c.isHome}
								<MenuItem
									icon={Power}
									disabled={c.isDefault && c.status !== 'disabled'}
									onclick={() => run(c, c.status === 'disabled' ? 'enable' : 'disable')}
								>
									{c.status === 'disabled' ? 'Enable' : 'Disable'}
								</MenuItem>
								<MenuSeparator />
								<MenuItem danger icon={Trash2} onclick={() => askDelete(c)}>Delete</MenuItem>
							{/if}
						</Menu>
					{/if}
				{/snippet}
				{#snippet empty()}
					<EmptyState size="sm" title="No clusters yet">
						{#snippet icon()}<Icon icon={Server} />{/snippet}
						<Button size="sm" icon={Plus} onclick={() => (connectOpen = true)}
							>Connect cluster</Button
						>
					</EmptyState>
				{/snippet}
			</Table>
		{/if}
	</Swap>
</Card>

<ConnectClusterModal
	bind:open={connectOpen}
	taken={clusters.map((c) => c.id)}
	onconnected={connected}
/>

<ConfirmModal
	bind:open={deleteOpen}
	title="Delete {deleting?.name ?? 'this cluster'}?"
	description="Orchard forgets this cluster and its credentials. Nothing on the cluster itself is removed."
	confirmLabel="Delete"
	confirmText={deleting?.id ?? null}
	onconfirm={confirmDelete}
	oncancel={() => undefined}
/>

<style>
	.name {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		min-width: 0;
	}
	.muted {
		color: var(--text-muted);
		font-size: var(--text-callout);
		white-space: nowrap;
	}
	.ident {
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
	}
</style>
