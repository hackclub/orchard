<script lang="ts">
	import { untrack } from 'svelte';
	import { CircleCheck, Info, OctagonX, ScrollText, TriangleAlert } from '@lucide/svelte';
	import {
		Button,
		EmptyState,
		Skeleton,
		type StatusKind,
		List,
		ListRow,
		ToneTile,
		RelativeTime,
		Icon
	} from '@orchardlabs/ui';
	import { LogViewer } from '$lib/components/ui';
	import CopyButton from '$lib/components/ui/CopyButton.svelte';
	import { explainExitCode, humanizeWarning, podLabel } from '$lib/utils/format';
	import { ansiLogLines } from '$lib/utils/log-sources.svelte';
	import { springCollapse } from '$lib/utils/motion.svelte';
	import type { EventsState, TimelineItem } from './events.svelte';

	let {
		events,
		deployment,
		active,
		demo,
		focusKilled = $bindable(false)
	}: {
		events: EventsState;
		deployment: any;
		active: boolean;
		demo: boolean;
		focusKilled?: boolean;
	} = $props();

	let open = $state<string | null>(null);
	let mounted = $state<string[]>([]);

	const SAMPLE: TimelineItem[] = ['sample-a', 'sample-b', 'sample-c'].map((key) => ({
		kind: 'killed',
		key,
		at: Date.now(),
		item: {
			entryId: key,
			pod: 'sample-app-00000',
			container: 'sample',
			reason: 'OOMKilled',
			exitCode: 137,
			finishedAt: null,
			capturedAt: ''
		}
	}));
	const SAMPLE_OUTPUT = Array(8).fill('A line of output from the container').join('\n');

	const TONE: Record<string, StatusKind> = {
		critical: 'error',
		error: 'error',
		warning: 'warning',
		info: 'neutral'
	};

	function refresh() {
		if (!deployment?.id) return;
		events.fetch(deployment.id, { demo, pods: deployment?.pods ?? [] });
	}

	$effect(() => {
		const id = deployment?.id;
		if (!id || !active) return;
		untrack(refresh);
	});

	function toggle(row: TimelineItem) {
		if (!mounted.includes(row.key)) mounted = [...mounted, row.key];
		open = open === row.key ? null : row.key;
		if (open && row.kind === 'killed' && deployment?.id) {
			events.capture(deployment.id, row.item.entryId, demo);
		}
	}

	$effect(() => {
		if (!focusKilled || !events.loaded) return;
		const row = events.items.find((r) => r.kind === 'killed');
		untrack(() => {
			focusKilled = false;
			if (row && open !== row.key) toggle(row);
		});
	});

	function describe(row: TimelineItem) {
		if (row.kind === 'killed') {
			const k = row.item;
			const why = explainExitCode(k.exitCode, k.reason);
			return {
				title: why?.short ?? k.reason,
				tone: TONE[why?.severity ?? 'error'],
				icon: OctagonX,
				parts: [
					k.reason,
					k.exitCode != null ? `exit ${k.exitCode}` : null,
					`${podLabel(k.pod)} / ${k.container}`
				].filter(Boolean) as string[]
			};
		}
		const w = row.item;
		const human = humanizeWarning(w.message ?? '');
		const severity = human?.severity ?? 'warning';
		return {
			title: human?.title ?? w.reason ?? 'Warning',
			tone: TONE[severity],
			icon: severity === 'info' ? Info : TriangleAlert,
			parts: [
				w.reason ?? 'Warning',
				(w.count ?? 1) > 1 ? `${w.count} times` : null,
				podLabel(w.pod)
			].filter(Boolean) as string[]
		};
	}
</script>

{#snippet output(logs: string)}
	<div class="captured">
		<div class="captured-head">
			<span>Last output before it stopped</span>
			<CopyButton value={logs} label="Copy output" />
		</div>
		<div class="captured-body">
			<LogViewer lines={ansiLogLines(logs)} surface="dark" />
		</div>
	</div>
{/snippet}

{#snippet timeline(items: TimelineItem[])}
	<List label="Events">
		{#each items as row (row.key)}
			{@const d = describe(row)}
			{@const expanded = open === row.key}
			<ListRow title={d.title} onclick={() => toggle(row)} selected={expanded}>
				{#snippet leading()}
					<ToneTile tone={d.tone} size={32}><Icon icon={d.icon} /></ToneTile>
				{/snippet}
				{#snippet subtitle()}
					<span class="parts">{d.parts.join(' · ')}</span>
				{/snippet}
				{#snippet trailing()}
					<span class="when"
						>{#if row.at}<RelativeTime date={row.at} />{/if}</span
					>
				{/snippet}
			</ListRow>
			{#if mounted.includes(row.key)}
				<div class="fold" inert={!expanded} {@attach springCollapse(() => !expanded)}>
					<div class="detail">
						{#if row.kind === 'killed'}
							{@const logs = events.captured[row.item.entryId]}
							{#if events.capturing === row.item.entryId || logs === undefined}
								<Skeleton>{@render output(SAMPLE_OUTPUT)}</Skeleton>
							{:else if logs}
								{@render output(logs)}
							{:else}
								<EmptyState size="sm" title="No output captured">
									{#snippet icon()}<Icon icon={ScrollText} />{/snippet}
								</EmptyState>
							{/if}
						{:else}
							{@const human = humanizeWarning(row.item.message ?? '')}
							{#if human?.hint}<p class="hint">{human.hint}</p>{/if}
							<p class="raw">{row.item.message}</p>
						{/if}
					</div>
				</div>
			{/if}
		{/each}
	</List>
{/snippet}

{#if events.error && !events.loaded}
	<EmptyState
		kind="error"
		title="Couldn't load events"
		description={events.error}
		onretry={refresh}
	/>
{:else if !events.loaded}
	<span class="sr-only" role="status">Loading events</span>
	<Skeleton>{@render timeline(SAMPLE)}</Skeleton>
{:else if events.items.length === 0}
	<EmptyState title="No crashes or Kubernetes warnings">
		{#snippet icon()}<Icon icon={CircleCheck} />{/snippet}
		<Button variant="secondary" loading={events.loading} onclick={refresh}>Check again</Button>
	</EmptyState>
{:else}
	{@render timeline(events.items)}
{/if}

<style>
	.parts {
		overflow: hidden;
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
		gap: var(--gap-related);
		padding: var(--space-4) var(--space-4) var(--space-4) var(--space-16);
		background: var(--bg-sunken);
	}
	.captured {
		display: flex;
		flex-direction: column;
		gap: var(--gap-related);
	}
	.captured-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: var(--control-sm);
		font-size: var(--text-caption);
		color: var(--text-muted);
	}
	.captured-body {
		display: flex;
		max-height: 20rem;
	}
	.hint {
		margin: 0;
		font-size: var(--text-callout);
		color: var(--text-default);
	}
	.raw {
		margin: 0;
		font-family: var(--font-mono);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		color: var(--text-muted);
		overflow-wrap: anywhere;
	}
</style>
