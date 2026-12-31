<script lang="ts">
	import { Globe, RefreshCw } from '@lucide/svelte';
	import {
		Button,
		Card,
		EmptyState,
		Skeleton,
		StatusBadge,
		type StatusKind,
		statusMeta,
		List,
		ListRow,
		RelativeTime,
		Swap,
		Icon
	} from '@orchardlabs/ui';

	export interface DnsRow {
		role: string;
		record: string;
		probe: string;
		label: string;
		detail: string;
		verdict: 'ok' | 'missing' | 'different' | 'unknown';
		addresses: string[];
		expected: string[];
		message: string;
	}

	export interface DnsReport {
		checkedAt: string;
		reference: string[];
		rows: DnsRow[];
	}

	let {
		report,
		error = null,
		loading = false,
		refreshing = false,
		onRefresh
	}: {
		report: DnsReport | null;
		error?: string | null;
		loading?: boolean;
		refreshing?: boolean;
		onRefresh: () => void;
	} = $props();

	const VERDICT: Record<DnsRow['verdict'], { kind: StatusKind; label: string }> = {
		ok: { kind: 'success', label: 'Points here' },
		missing: { kind: 'warning', label: 'No record' },
		different: { kind: 'info', label: 'Different address' },
		unknown: { kind: 'neutral', label: 'Unverified' }
	};

	const SAMPLE_ROWS: DnsRow[] = ['dashboard', 'apps', 'registry'].map((role) => ({
		role,
		record: `${role}.orchard.example`,
		probe: `${role}.orchard.example`,
		label: 'Orchard dashboard',
		detail: '',
		verdict: 'ok',
		addresses: ['192.0.2.10'],
		expected: [],
		message: 'Points to this server.'
	}));

	const stage = $derived(
		loading || (refreshing && !report)
			? 'loading'
			: error && !report
				? 'error'
				: !report || report.rows.length === 0
					? 'empty'
					: 'ready'
	);
</script>

{#snippet headerActions()}
	{#if report}
		<span class="checked">Checked <RelativeTime date={report.checkedAt} /></span>
	{/if}
	<Button
		variant="secondary"
		size="sm"
		icon={RefreshCw}
		loading={refreshing}
		disabled={loading}
		onclick={onRefresh}
	>
		Check again
	</Button>
{/snippet}

{#snippet records(rows: DnsRow[])}
	<div class="rows">
		<List inset={false} label="DNS records">
			{#each rows as row (row.record)}
				{@const verdict = VERDICT[row.verdict]}
				<ListRow flush title={row.record}>
					{#snippet subtitle()}
						<span class="lines">
							<span>{row.label}. {row.message}</span>
							{#if row.addresses.length}
								<span>Resolves to {row.addresses.join(', ')}</span>
							{/if}
							{#if row.verdict !== 'ok' && row.expected.length}
								<span>Should resolve to {row.expected.join(', ')}</span>
							{/if}
							{#if row.probe !== row.record}
								<span>Checked with {row.probe}</span>
							{/if}
						</span>
					{/snippet}
					{#snippet trailing()}
						<StatusBadge meta={statusMeta(verdict.kind, verdict.label)} />
					{/snippet}
				</ListRow>
			{/each}
		</List>
	</div>
{/snippet}

<Card
	title="DNS"
	description="Every hostname must point to the same place as the dashboard, or it can't get a certificate."
	actions={stage === 'ready' || stage === 'loading' ? headerActions : undefined}
>
	<Swap key={stage}>
		{#if stage === 'loading'}
			<span class="sr-only" role="status">Checking DNS</span>
			<Skeleton>{@render records(SAMPLE_ROWS)}</Skeleton>
		{:else if stage === 'error'}
			<EmptyState
				kind="error"
				size="sm"
				title="Couldn't check DNS"
				description={error ?? undefined}
				onretry={onRefresh}
			/>
		{:else if stage === 'empty'}
			<EmptyState size="sm" title="No domain to check">
				{#snippet icon()}<Icon icon={Globe} />{/snippet}
				<Button size="sm" icon={RefreshCw} loading={refreshing} onclick={onRefresh}>
					Check again
				</Button>
			</EmptyState>
		{:else if report}
			{@render records(report.rows)}
		{/if}
	</Swap>
</Card>

<style>
	.checked {
		color: var(--text-faint);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		white-space: nowrap;
	}
	.rows {
		margin-block: calc(var(--space-3) * -1);
	}
	.lines {
		display: flex;
		flex-direction: column;
		gap: var(--gap-hint);
		min-width: 0;
		white-space: normal;
		overflow-wrap: anywhere;
	}
</style>
