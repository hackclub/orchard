<script lang="ts">
	import { untrack } from 'svelte';
	import { CircleCheck, OctagonX, SquareTerminal } from '@lucide/svelte';
	import {
		Button,
		EmptyState,
		Skeleton,
		type StatusKind,
		List,
		ListRow,
		ToneTile,
		RelativeTime,
		tip,
		Icon
	} from '@orchardlabs/ui';
	import { LogViewer } from '$lib/components/ui';
	import { explainExitCode } from '$lib/utils/format';
	import { ansiLogLines } from '$lib/utils/log-sources.svelte';
	import { springCollapse } from '$lib/utils/motion.svelte';

	type Killed = {
		entryId: string;
		pod: string;
		container: string;
		reason: string;
		exitCode: number | null;
		finishedAt: string | null;
	};

	let {
		list,
		loading,
		error = null,
		logs,
		logsLoading,
		failedLogs = [],
		expanded,
		onToggle,
		onRefresh,
		onRetryLogs,
		podShortName
	}: {
		list: Killed[];
		loading: boolean;
		error?: string | null;
		logs: Record<string, string>;
		logsLoading: string | null;
		failedLogs?: string[];
		expanded: string | null;
		onToggle?: (entryId: string) => void;
		onRefresh?: () => void;
		onRetryLogs?: (entryId: string) => void;
		podShortName: (name: string) => string;
	} = $props();

	const TONE: Record<string, StatusKind> = {
		critical: 'error',
		error: 'error',
		warning: 'warning',
		info: 'neutral'
	};

	const SAMPLE: Killed[] = [1, 2, 3].map((n) => ({
		entryId: `sample-${n}`,
		pod: 'postgres-1',
		container: 'postgres',
		reason: 'OOMKilled',
		exitCode: 137,
		finishedAt: new Date(Date.now() - n * 3_600_000).toISOString()
	}));

	let mounted = $state<string[]>([]);

	$effect(() => {
		const id = expanded;
		if (!id) return;
		untrack(() => {
			if (!mounted.includes(id)) mounted = [...mounted, id];
		});
	});

	function describe(k: Killed) {
		const why = explainExitCode(k.exitCode, k.reason);
		return {
			title: why?.short ?? k.reason,
			tone: TONE[why?.severity ?? 'error'],
			parts: [
				k.reason,
				k.exitCode != null ? `exit ${k.exitCode}` : null,
				podShortName(k.pod)
			].filter(Boolean) as string[]
		};
	}
</script>

{#snippet entry(k: Killed, open: boolean)}
	{@const d = describe(k)}
	<ListRow title={d.title} onclick={() => onToggle?.(k.entryId)} selected={open}>
		{#snippet leading()}
			<ToneTile tone={d.tone} size={32}><Icon icon={OctagonX} /></ToneTile>
		{/snippet}
		{#snippet subtitle()}
			<span class="parts" {@attach tip(() => d.parts.join(' · '))}>{d.parts.join(' · ')}</span>
		{/snippet}
		{#snippet trailing()}
			<span class="when"
				>{#if k.finishedAt}<RelativeTime date={k.finishedAt} />{/if}</span
			>
		{/snippet}
	</ListRow>
{/snippet}

<div class="killed">
	{#if loading && list.length === 0}
		<span class="sr-only" role="status">Loading killed containers</span>
		<Skeleton>
			<List>
				{#each SAMPLE as k (k.entryId)}
					{@render entry(k, false)}
				{/each}
			</List>
		</Skeleton>
	{:else if error && list.length === 0}
		<EmptyState
			kind="error"
			title="Couldn't load killed containers"
			description={error}
			onretry={() => onRefresh?.()}
		/>
	{:else if list.length === 0}
		<EmptyState title="Nothing was killed in the last 24 hours">
			{#snippet icon()}<Icon icon={CircleCheck} />{/snippet}
			<Button variant="secondary" size="sm" {loading} onclick={() => onRefresh?.()}
				>Check again</Button
			>
		</EmptyState>
	{:else}
		<List label="Killed in the last 24 hours">
			{#each list as k (k.entryId)}
				{@const open = expanded === k.entryId}
				{@render entry(k, open)}
				{#if mounted.includes(k.entryId)}
					<div class="fold" inert={!open} {@attach springCollapse(() => !open)}>
						<div class="detail">
							{#if failedLogs.includes(k.entryId)}
								<EmptyState
									kind="error"
									size="sm"
									title="Couldn't load this output"
									onretry={() => onRetryLogs?.(k.entryId)}
								/>
							{:else}
								<div class="output">
									<LogViewer
										toolbar
										filename="{podShortName(k.pod)}-killed"
										lines={ansiLogLines(logs[k.entryId] ?? '')}
										loading={logsLoading === k.entryId || logs[k.entryId] === undefined}
									>
										{#snippet empty()}
											<EmptyState size="sm" title="Nothing was captured before it stopped">
												{#snippet icon()}<Icon icon={SquareTerminal} />{/snippet}
											</EmptyState>
										{/snippet}
									</LogViewer>
								</div>
							{/if}
						</div>
					</div>
				{/if}
			{/each}
		</List>
	{/if}
</div>

<style>
	.killed {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
	}
	.parts {
		min-width: 0;
		overflow-x: clip;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.when {
		font-size: var(--text-callout);
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
		--rond: var(--rond-data);
		white-space: nowrap;
	}
	.fold {
		box-shadow: inset 0 1px 0 var(--border-default);
	}
	.detail {
		display: flex;
		flex-direction: column;
		padding: var(--space-3) var(--space-4) var(--space-4) var(--space-16);
		background: var(--bg-sunken);
	}
	.output {
		display: flex;
		flex-direction: column;
		max-height: 18rem;
	}
</style>
