<script lang="ts">
	import { onMount } from 'svelte';
	import { apiFetch } from '$lib/stores';
	import { formatCpuMilli, formatMemoryBytes } from '$lib/quantity';
	import { springRotate } from '$lib/utils/motion.svelte';
	import { ChevronRight, Gauge, RefreshCw } from '@lucide/svelte';
	import {
		CellFacts,
		ItemLabel,
		Button,
		Card,
		EmptyState,
		Metric,
		Skeleton,
		Table,
		type TableColumn,
		Swap,
		tip,
		Icon
	} from '@orchardlabs/ui';
	import { Avatar, Stack } from '$lib/components/ui';
	import { plural } from '$lib/components/admin/clusters';

	interface UsageRow {
		organization: { id: string; name: string; slug: string; avatarUrl: string | null };
		cpuMilli: number;
		memoryBytes: number;
		pods: number;
		byNode: Array<{ nodeName: string; cpuMilli: number; memBytes: number; pods: number }>;
	}

	type TableRow =
		| { kind: 'org'; key: string; org: UsageRow }
		| {
				kind: 'node';
				key: string;
				orgId: string;
				node: UsageRow['byNode'][number];
		  };

	const COLUMNS: TableColumn<TableRow>[] = [
		{ id: 'name', label: 'Organization', width: 'minmax(0, 1fr)' },
		{ id: 'cpu', label: 'CPU requested', numeric: true },
		{ id: 'memory', label: 'Memory requested', numeric: true, from: 'md' },
		{ id: 'pods', label: 'Pods', numeric: true, from: 'md' },
		{ id: 'nodes', label: 'Nodes', numeric: true, from: 'md' }
	];

	const GIB = 1024 ** 3;
	const SAMPLE_TOTALS = { cpuMilli: 12500, memoryBytes: 48 * GIB, pods: 86 };
	const SAMPLE: TableRow[] = ['Storefront', 'Data team', 'Platform', 'Research', 'Labs'].map(
		(name, i) => ({
			kind: 'org',
			key: name,
			org: {
				organization: { id: `sample-${i}`, name, slug: 'sample', avatarUrl: null },
				cpuMilli: 2500,
				memoryBytes: 8 * GIB,
				pods: 16,
				byNode: [{ nodeName: 'node', cpuMilli: 2500, memBytes: 8 * GIB, pods: 16 }]
			}
		})
	);

	let rows = $state<UsageRow[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let expanded = $state<Record<string, boolean>>({});

	const stage = $derived(error ? 'error' : !loading && rows.length === 0 ? 'empty' : 'ready');

	const tableRows = $derived(
		rows.flatMap((org): TableRow[] => [
			{ kind: 'org', key: org.organization.id, org },
			...(expanded[org.organization.id]
				? org.byNode.map((node): TableRow => ({
						kind: 'node',
						key: `${org.organization.id}:${node.nodeName}`,
						orgId: org.organization.id,
						node
					}))
				: [])
		])
	);

	const totals = $derived({
		cpuMilli: rows.reduce((a, r) => a + r.cpuMilli, 0),
		memoryBytes: rows.reduce((a, r) => a + r.memoryBytes, 0),
		pods: rows.reduce((a, r) => a + r.pods, 0)
	});

	async function load() {
		loading = true;
		error = null;
		try {
			const res = await apiFetch('/apiv1/admin/usage');
			if (!res.ok) throw new Error(`The server answered ${res.status}.`);
			const next: UsageRow[] = await res.json();
			rows = next.toSorted((a, b) => b.cpuMilli - a.cpuMilli);
		} catch (e) {
			error = e instanceof Error ? e.message : "Couldn't load usage";
		} finally {
			loading = false;
		}
	}

	function toggle(row: TableRow) {
		const id = row.kind === 'org' ? row.org.organization.id : row.orgId;
		expanded[id] = !expanded[id];
	}

	function rowLabel(row: TableRow) {
		if (row.kind === 'node') return `Collapse nodes`;
		const name = row.org.organization.name;
		return `${expanded[row.org.organization.id] ? 'Collapse' : 'Expand'} nodes for ${name}`;
	}

	onMount(load);
</script>

{#snippet tiles(totals: { cpuMilli: number; memoryBytes: number; pods: number })}
	<div class="metrics">
		<Card>
			<Metric label="Total CPU requested" value={formatCpuMilli(totals.cpuMilli)} />
		</Card>
		<Card>
			<Metric label="Total memory requested" value={formatMemoryBytes(totals.memoryBytes)} />
		</Card>
		<Card><Metric label="Total pods" value={totals.pods} /></Card>
	</div>
{/snippet}

<Swap key={stage}>
	{#if stage === 'error'}
		<EmptyState
			kind="error"
			title="Couldn't load usage"
			description={error ?? undefined}
			onretry={load}
		/>
	{:else if stage === 'empty'}
		<Card flush>
			<EmptyState title="No workloads running yet">
				{#snippet icon()}<Icon icon={Gauge} />{/snippet}
				<Button variant="secondary" icon={RefreshCw} onclick={load}>Refresh</Button>
			</EmptyState>
		</Card>
	{:else}
		<Stack gap="md">
			{#if loading}
				<Skeleton>{@render tiles(SAMPLE_TOTALS)}</Skeleton>
			{:else}
				{@render tiles(totals)}
			{/if}

			<Table
				columnMin="0"
				columns={COLUMNS}
				rows={tableRows}
				{loading}
				sample={SAMPLE}
				rowKey={(row) => row.key}
				onRowClick={toggle}
				{rowLabel}
				label="Usage by organization"
			>
				{#snippet cell(row, col)}
					{#if row.kind === 'org'}
						{#if col.id === 'name'}
							<CellFacts
								facts={[
									formatMemoryBytes(row.org.memoryBytes),
									plural(row.org.pods, 'pod'),
									plural(row.org.byNode.length, 'node')
								]}
								><ItemLabel title={row.org.organization.name}>
									{#snippet leading()}
										<span class="lead">
											<span
												class="chevron"
												class:chevron--none={row.org.byNode.length === 0}
												{@attach springRotate(() => expanded[row.org.organization.id], {
													rest: 0,
													on: 90
												})}
											>
												<Icon icon={ChevronRight} text="footnote" />
											</span>
											<Avatar
												user={{
													id: row.org.organization.id,
													imageUrl: row.org.organization.avatarUrl
												}}
												size={24}
												shape="organization"
											/>
										</span>
									{/snippet}
								</ItemLabel></CellFacts
							>
						{:else if col.id === 'cpu'}
							{formatCpuMilli(row.org.cpuMilli)}
						{:else if col.id === 'memory'}
							{formatMemoryBytes(row.org.memoryBytes)}
						{:else if col.id === 'pods'}
							{row.org.pods}
						{:else}
							{row.org.byNode.length}
						{/if}
					{:else if col.id === 'name'}
						<CellFacts facts={[formatMemoryBytes(row.node.memBytes), plural(row.node.pods, 'pod')]}
							><span class="node" {@attach tip(() => row.node.nodeName)}>{row.node.nodeName}</span
							></CellFacts
						>
					{:else if col.id === 'cpu'}
						<span class="muted">{formatCpuMilli(row.node.cpuMilli)}</span>
					{:else if col.id === 'memory'}
						<span class="muted">{formatMemoryBytes(row.node.memBytes)}</span>
					{:else if col.id === 'pods'}
						<span class="muted">{row.node.pods}</span>
					{/if}
				{/snippet}
			</Table>
		</Stack>
	{/if}
</Swap>

<style>
	.metrics {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
		gap: var(--gap-row);
	}
	.lead {
		display: inline-flex;
		align-items: center;
		gap: var(--gap-related);
	}
	.chevron {
		display: inline-flex;
		color: var(--text-faint);
	}
	.chevron--none {
		visibility: hidden;
	}
	.node {
		min-width: 0;
		padding-left: var(--space-16);
		overflow-x: clip;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--text-muted);
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-footnote);
	}
	.muted {
		color: var(--text-muted);
	}
</style>
