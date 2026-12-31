<script lang="ts">
	import { Database, History, Pause, Play, RefreshCw, SquareTerminal } from '@lucide/svelte';
	import { untrack } from 'svelte';
	import PodTerminal from '$lib/components/PodTerminal.svelte';
	import TerminalSettings from '$lib/components/TerminalSettings.svelte';
	import {
		Button,
		Console,
		EmptyState,
		Menu,
		MenuItem,
		SelectTrigger,
		StatusDot,
		statusMeta,
		tip,
		Icon
	} from '@orchardlabs/ui';
	import { LogViewer } from '$lib/components/ui';
	import { ansiLogLines } from '$lib/utils/log-sources.svelte';
	import ConsoleKilled from './ConsoleKilled.svelte';
	import type { DatabaseDetail, DatabasePod, TerminalTab as TerminalTabType } from './types';

	let {
		database,
		visible = true,
		logs,
		logsLoading,
		logsError = null,
		logsRef = $bindable(),
		activeConsoleTab = $bindable(),
		terminalTabs = $bindable(),
		consoleExpanded = $bindable(),
		tailLines = $bindable(),
		logsPodName = $bindable(''),
		logsPrevious = $bindable(false),
		killedList = [],
		killedLoading = false,
		killedError = null,
		killedLogs = {},
		killedLogsLoading = null,
		killedLogsFailed = [],
		expandedKilled = null,
		onFetchLogs,
		onRetryLogs = undefined,
		onFetchKilled,
		onToggleKilled,
		onRetryKilledLogs,
		onOpenSqlShell,
		sqlShellOpening = false,
		onCloseTerminalTab,
		onTerminalTitle,
		onTerminalBell,
		onTerminalSession,
		podShortName
	}: {
		database: DatabaseDetail;
		visible?: boolean;
		logs: string;
		logsLoading: boolean;
		logsError?: string | null;
		logsRef: HTMLPreElement | null;
		activeConsoleTab: string;
		terminalTabs: TerminalTabType[];
		consoleExpanded: boolean;
		tailLines: number;
		logsPodName?: string;
		logsPrevious?: boolean;
		killedList?: {
			entryId: string;
			pod: string;
			container: string;
			reason: string;
			exitCode: number | null;
			finishedAt: string | null;
		}[];
		killedLoading?: boolean;
		killedError?: string | null;
		killedLogs?: Record<string, string>;
		killedLogsLoading?: string | null;
		killedLogsFailed?: string[];
		expandedKilled?: string | null;
		onFetchLogs: () => void | Promise<boolean | void>;
		onRetryLogs?: () => void;
		onFetchKilled?: () => void;
		onToggleKilled?: (entryId: string) => void;
		onRetryKilledLogs?: (entryId: string) => void;
		onOpenSqlShell: () => void | Promise<void>;
		sqlShellOpening?: boolean;
		onCloseTerminalTab: (id: string) => void;
		onTerminalTitle?: (id: string, title: string) => void;
		onTerminalBell?: (id: string) => void;
		onTerminalSession?: (id: string, handle: string) => void;
		podShortName: (name: string) => string;
	} = $props();

	let consoleAnimating = $state(false);

	const FOLLOW_MS = 5_000;
	const PAGE_LINES = 500;
	const MAX_LINES = 5_000;

	const dedicated = $derived(database.mode === 'cnpg' || database.mode === 'container');
	const pods = $derived(database.pods ?? []);

	const primaryName = $derived.by(() => {
		const current = database.liveStatus?.currentPrimary;
		if (current && pods.some((p) => p.name === current)) return current;
		return pods.find((p) => p.role === 'primary')?.name ?? pods[0]?.name ?? null;
	});

	const ordered = $derived(
		[...pods].sort((a, b) => Number(b.name === primaryName) - Number(a.name === primaryName))
	);

	const selectedName = $derived(logsPodName || primaryName || '');
	const podGone = $derived(
		!!logsPodName && pods.length > 0 && !pods.some((p) => p.name === logsPodName)
	);

	let paused = $state(false);
	let frozen = $state('');
	let loadingMore = $state(false);
	let earlierFailed = $state(false);
	let scrolledUp = $state(false);
	let visibility = $state<DocumentVisibilityState>('visible');

	const shown = $derived(paused ? frozen : logs);
	const lines = $derived(ansiLogLines(shown));
	const rawCount = $derived(shown ? shown.replace(/\n+$/, '').split('\n').length : 0);
	const atStart = $derived(tailLines >= MAX_LINES || (!!shown && rawCount < tailLines));

	function roleOf(name: string) {
		if (database.mode !== 'cnpg') return null;
		return name === primaryName ? 'Primary' : 'Standby';
	}

	function restarted(pod: DatabasePod) {
		const statuses = pod.containerStatuses;
		if (!statuses?.length) return null;
		return statuses.some((c) => (c.restartCount ?? 0) > 0);
	}

	const sourceLabel = $derived.by(() => {
		if (!selectedName) return null;
		const role = roleOf(selectedName);
		return role ? `${podShortName(selectedName)} · ${role}` : podShortName(selectedName);
	});

	const primaryPod = $derived(pods.find((p) => p.name === primaryName) ?? null);

	$effect(() => {
		const primary = primaryName;
		if (!primary) return;
		untrack(() => {
			if (logsPodName) return;
			logsPodName = primary;
			onFetchLogs();
		});
	});

	$effect(() => {
		const following =
			visible &&
			!paused &&
			!logsPrevious &&
			!podGone &&
			activeConsoleTab === 'logs' &&
			visibility === 'visible' &&
			!!selectedName;
		if (!following) return;
		const timer = setInterval(() => onFetchLogs(), FOLLOW_MS);
		return () => clearInterval(timer);
	});

	function pick(name: string, previous: boolean) {
		paused = false;
		scrolledUp = false;
		earlierFailed = false;
		logsPodName = name;
		logsPrevious = previous;
		onFetchLogs();
	}

	function togglePause() {
		if (!paused) frozen = logs;
		paused = !paused;
	}

	async function loadEarlier() {
		if (loadingMore || atStart || paused) return;
		loadingMore = true;
		earlierFailed = false;
		const before = tailLines;
		tailLines = Math.min(before + PAGE_LINES, MAX_LINES);
		try {
			if ((await onFetchLogs()) === false) {
				tailLines = before;
				earlierFailed = true;
			}
		} finally {
			loadingMore = false;
		}
	}
</script>

<svelte:document bind:visibilityState={visibility} />

{#if !dedicated}
	<div class="shared">
		<EmptyState
			title="Terminal needs a dedicated database"
			description="Shared databases don't have their own terminal."
		>
			{#snippet icon()}<Icon icon={SquareTerminal} />{/snippet}
		</EmptyState>
	</div>
{:else}
	<Console
		tabs={[
			{ id: 'logs', label: 'Logs' },
			{ id: 'killed', label: 'Killed' },
			...terminalTabs.map((t) => ({
				id: t.id,
				label: t.title || t.label,
				icon: SquareTerminal,
				closable: true,
				bell: t.bell
			}))
		]}
		bind:value={activeConsoleTab}
		bind:expanded={consoleExpanded}
		bind:animating={consoleAnimating}
		onselect={(id) => {
			const t = terminalTabs.find((x) => x.id === id);
			if (t) t.bell = false;
		}}
		onclose={onCloseTerminalTab}
		notice={activeConsoleTab === 'logs' && selectedName && !logsPrevious && (podGone || paused)
			? logsNotice
			: undefined}
	>
		{#snippet tools()}
			{#if activeConsoleTab === 'logs'}
				<Menu placement="bottom-end">
					{#snippet trigger(attrs, isOpen)}
						<SelectTrigger
							shape="capsule"
							{...attrs}
							open={isOpen}
							size="sm"
							mono
							prefix={logsPrevious ? 'Previous' : undefined}
							value={sourceLabel}
							placeholder="Pick an instance"
						/>
					{/snippet}
					{#each ordered as pod (pod.name)}
						{@const here = selectedName === pod.name}
						{@const role = roleOf(pod.name)}
						{@const died = restarted(pod)}
						<MenuItem
							icon={Database}
							checked={here && !logsPrevious}
							description={role ?? undefined}
							onclick={() => pick(pod.name, false)}
						>
							{podShortName(pod.name)}
						</MenuItem>
						{#if died !== false || (here && logsPrevious)}
							<MenuItem
								icon={History}
								checked={here && logsPrevious}
								description="Output from before the last restart"
								onclick={() => pick(pod.name, true)}
							>
								{podShortName(pod.name)}
							</MenuItem>
						{/if}
					{/each}
				</Menu>
				{#if !logsPrevious}
					<Button
						shape="capsule"
						variant="ghost"
						size="sm"
						icon={paused ? Play : Pause}
						label={paused ? 'Resume logs' : 'Pause logs'}
						onclick={togglePause}
					/>
				{/if}
			{:else if activeConsoleTab === 'killed' && killedList.length > 0}
				<Button
					shape="capsule"
					variant="ghost"
					size="sm"
					icon={RefreshCw}
					label="Check again"
					loading={killedLoading}
					onclick={() => onFetchKilled?.()}
				/>
			{/if}

			<Button
				shape="capsule"
				variant="secondary"
				size="sm"
				icon={SquareTerminal}
				loading={sqlShellOpening}
				disabled={!primaryPod}
				tooltip={primaryPod
					? 'Open a psql session as the app role'
					: 'Waiting for the Postgres pod'}
				onclick={() => onOpenSqlShell()}>SQL shell</Button
			>

			<TerminalSettings />
		{/snippet}

		{#if activeConsoleTab === 'logs'}
			<LogViewer
				toolbar
				filename={selectedName ? `${podShortName(selectedName)}-postgres` : 'postgres'}
				{lines}
				loading={logsLoading && !logs}
				error={logsError}
				onretry={onRetryLogs}
				{loadingMore}
				{atStart}
				{earlierFailed}
				bind:scrolledUp
				onLoadEarlier={loadEarlier}
			>
				{#snippet empty()}
					<EmptyState
						title={selectedName ? 'No output yet' : 'Waiting for the Postgres pod to be scheduled'}
					>
						{#snippet icon()}<Icon icon={SquareTerminal} />{/snippet}
					</EmptyState>
				{/snippet}
			</LogViewer>
		{:else if activeConsoleTab === 'killed'}
			<ConsoleKilled
				list={killedList}
				loading={killedLoading}
				error={killedError}
				logs={killedLogs}
				logsLoading={killedLogsLoading}
				failedLogs={killedLogsFailed}
				expanded={expandedKilled}
				onToggle={onToggleKilled}
				onRefresh={onFetchKilled}
				onRetryLogs={onRetryKilledLogs}
				{podShortName}
			/>
		{/if}
		{#each terminalTabs as ttab (ttab.id)}
			<PodTerminal
				podName={ttab.podName}
				namespace={database.namespace ?? 'default'}
				container={ttab.container}
				visible={visible && activeConsoleTab === ttab.id}
				resizeFrozen={consoleAnimating}
				sessionHandle={ttab.sessionHandle}
				onTitle={(title) => onTerminalTitle?.(ttab.id, title)}
				onBell={() => onTerminalBell?.(ttab.id)}
				onSession={(handle) => onTerminalSession?.(ttab.id, handle)}
			/>
		{/each}
	</Console>
{/if}

{#snippet logsNotice()}
	{#if podGone}
		<StatusDot meta={statusMeta('neutral', 'Gone')} size={8} />
		<span class="notice-text" {@attach tip(() => selectedName)}
			>{podShortName(selectedName)} is gone</span
		>
		{#if primaryName && primaryName !== selectedName}
			<Button
				shape="capsule"
				variant="secondary"
				size="sm"
				onclick={() => primaryName && pick(primaryName, false)}
				>Show {podShortName(primaryName)}</Button
			>
		{/if}
	{:else}
		<StatusDot meta={statusMeta('neutral', 'Paused')} size={8} />
		<span>Paused</span>
		<Button shape="capsule" variant="secondary" size="sm" onclick={togglePause}>Resume</Button>
	{/if}
{/snippet}

<style>
	.shared {
		height: 100%;
		border: 1px solid var(--console-edge);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--console-bg);
		color: var(--console-text);
	}
	.notice-text {
		min-width: 0;
		overflow-x: clip;
		text-overflow: ellipsis;
	}
</style>
