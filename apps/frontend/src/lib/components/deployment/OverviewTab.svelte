<script lang="ts">
	import { Boxes, Pause, Play, SquareTerminal } from '@lucide/svelte';
	import { untrack } from 'svelte';
	import { page } from '$app/stores';
	import {
		Button,
		Console,
		EmptyState,
		Grid,
		GridCell,
		Menu,
		MenuItem,
		SelectTrigger,
		StatusDot,
		statusMeta,
		Icon
	} from '@orchardlabs/ui';
	import { LogViewer } from '$lib/components/ui';
	import UsageCard from './UsageCard.svelte';
	import ErrorsCard from './ErrorsCard.svelte';
	import PodsList, { lastSheet } from './PodsList.svelte';
	import { UsageHistory } from './usage-history.svelte';
	import { animate } from 'motion';
	import { decorativeMotion } from '$lib/utils/motion.svelte';
	import { PodLogSource } from '$lib/utils/log-sources.svelte';
	import PodTerminal from '$lib/components/PodTerminal.svelte';
	import TerminalSettings from '$lib/components/TerminalSettings.svelte';
	import type { Pod, TerminalTabInfo } from '$lib/types/deployment';
	import { crashOrder, replicaDrift, type CrashOrder } from './deployment-helpers';

	let {
		deployment,
		activePods,
		resourcePressure,
		selectedPod = $bindable(),
		podGone = false,
		replacementPod = null,
		selectedContainer = $bindable(),
		scaleReplicas = $bindable(),
		consoleExpanded,
		consoleAnimating = $bindable(),
		consoleVisible = true,
		fresh = true,
		consoleRef = $bindable(),
		scaling,
		deletingPod,
		activeConsoleTab = $bindable(),
		terminalTabs = $bindable(),
		onScaleDeployment,
		onScaleChange,
		onDeletePod,
		onToggleConsoleExpand,
		onOpenShell,
		onCloseTerminalTab,
		onTerminalTitle,
		onTerminalBell,
		onTerminalSession,
		onSelectLogsPod,
		onSetTabMetrics,
		onRefreshPods,
		podVersions = [],
		podLabel
	}: {
		deployment: any;
		activePods: Pod[];
		resourcePressure: {
			cpuLimit: number | null;
			memLimit: number | null;
			cpuRatio: number | null;
			memRatio: number | null;
		};
		selectedPod: string;
		podGone?: boolean;
		replacementPod?: string | null;
		selectedContainer: string;
		scaleReplicas: number;
		consoleExpanded: boolean;
		consoleAnimating: boolean;
		consoleVisible?: boolean;
		fresh?: boolean;
		consoleRef: HTMLElement | null;
		scaling: boolean;
		deletingPod: string | null;
		activeConsoleTab: string;
		terminalTabs: TerminalTabInfo[];
		onScaleDeployment: () => void;
		onScaleChange: (value: number) => void;
		onDeletePod: (podName: string) => void;
		onToggleConsoleExpand: () => void;
		onOpenShell: (podName: string, container: string) => void;
		onCloseTerminalTab: (id: string) => void;
		onTerminalTitle?: (id: string, title: string) => void;
		onTerminalBell?: (id: string) => void;
		onTerminalSession?: (id: string, handle: string) => void;
		onSelectLogsPod: (podName: string, containerName?: string) => void;
		onSetTabMetrics: (view?: 'metrics' | 'errors') => void;
		onRefreshPods: () => void;
		podVersions?: import('$health').ClassifiedPod[];
		podLabel: (podName: string) => string;
	} = $props();

	let podSheet = $state(lastSheet.height);

	const usage = new UsageHistory();

	$effect(() => {
		const id = deployment?.id;
		if (id) untrack(() => usage.load(id));
	});

	$effect(() => {
		const cpu = deployment?.totalCpuUsage;
		const mem = deployment?.totalMemoryUsage;
		untrack(() => usage.push(cpu, mem));
	});

	const drift = $derived(deployment ? replicaDrift(deployment) : null);

	let showPreviousLogs = $state(false);
	let logsPaused = $state(false);
	let logStream = $state<'live' | 'down'>('live');
	let logStreamAttempt = $state(0);
	let visibility = $state<DocumentVisibilityState>('visible');
	let logsScrolledUp = $state(false);

	const logSource = new PodLogSource({
		podName: () => selectedPod,
		namespace: () => deployment?.namespace ?? 'default',
		container: () => selectedContainer,
		previous: () => showPreviousLogs,
		restarts: () =>
			((deployment?.pods ?? []) as Pod[])
				.find((p) => p.name === selectedPod)
				?.containers?.find((c) => c.name === selectedContainer)?.restartCount ?? 0
	});

	let crashLogsFor: string | null = null;

	function backingOff(pod: string, container: string) {
		const found = (deployment.pods ?? []).find((p: Pod) => p.name === pod) as
			| (Pod & { containers?: { name: string; reason?: string | null }[] })
			| undefined;
		return found?.containers?.find((c) => c.name === container)?.reason === 'CrashLoopBackOff';
	}

	$effect(() => {
		const pod = selectedPod;
		const container = selectedContainer;
		if (!pod || !container) return;
		const wantsCrash =
			crashLogsFor === `${pod}/${container}` || untrack(() => backingOff(pod, container));
		crashLogsFor = null;
		untrack(() => {
			showPreviousLogs = wantsCrash;
			logsScrolledUp = false;
			logSource.clear();
			logSource.refresh();
		});
	});

	$effect(() => {
		logStreamAttempt;
		const id = deployment?.id;
		const pod = selectedPod;
		const following =
			!logsPaused &&
			!podGone &&
			!showPreviousLogs &&
			activeConsoleTab === 'logs' &&
			visibility === 'visible';
		if (!following || !id || !pod || !selectedContainer) return;
		let wake: ReturnType<typeof setTimeout> | null = null;
		let down: ReturnType<typeof setTimeout> | null = null;
		const markDown = () => {
			down ??= setTimeout(() => (logStream = 'down'), 4_000);
		};
		markDown();
		const es = new EventSource(
			`/apiv1/observe/deployments/${encodeURIComponent(id)}/logs/stream?tailLines=1`
		);
		es.onopen = () => {
			if (down) clearTimeout(down);
			down = null;
			logStream = 'live';
			untrack(() => logSource.refresh(true));
		};
		es.onerror = () => {
			if (es.readyState === EventSource.CLOSED) logStream = 'down';
			else markDown();
		};
		es.onmessage = (e) => {
			if (wake) return;
			try {
				const data = JSON.parse(e.data);
				const lines: { pod?: string }[] = data.lines ?? [];
				if (!lines.some((l) => !l.pod || l.pod === pod)) return;
			} catch {
				return;
			}
			wake = setTimeout(() => {
				wake = null;
				logSource.refresh(true);
			}, 300);
		};
		return () => {
			es.close();
			if (wake) clearTimeout(wake);
			if (down) clearTimeout(down);
			logStream = 'live';
		};
	});

	const sourceLabel = $derived(
		selectedPod
			? `${podLabel(selectedPod)}${selectedContainer ? ` / ${selectedContainer}` : ''}`
			: null
	);

	const shellCombos = $derived(
		((deployment.pods ?? []) as Pod[]).flatMap((pod) =>
			(pod.containers ?? []).map((c) => ({ podName: pod.name, container: c.name }))
		)
	);

	let held: CrashOrder | null = null;
	const cells = $derived.by(() => {
		held = crashOrder(held, deployment?.id, fresh ? deployment?.pods : undefined);
		return held?.crashing
			? (['console', 'pods', 'errors', 'usage'] as const)
			: (['errors', 'usage', 'console', 'pods'] as const);
	});

	function revealConsole() {
		const el = consoleRef;
		if (!el) return;
		const r = el.getBoundingClientRect();
		const offscreen = r.top < 0 || r.bottom > window.innerHeight;
		if (offscreen) {
			el.scrollIntoView({
				behavior: decorativeMotion() ? 'smooth' : 'auto',
				block: 'nearest'
			});
		}
		if (!decorativeMotion()) return;
		animate(el, { '--console-flash': [0, 1, 0] }, { duration: 1.1, ease: 'easeOut' });
	}

	function openCurrentLogs(pod: Pod, containerName?: string) {
		const container = containerName ?? pod.containers?.[0]?.name ?? selectedContainer;
		crashLogsFor = null;
		activeConsoleTab = 'logs';
		onSelectLogsPod(pod.name, container);
		showPreviousLogs = false;
		logSource.resetPagination();
		logSource.refresh();
		revealConsole();
	}

	function openCrashLogs(pod: Pod, containerName?: string) {
		const crashed = (pod.containers ?? []).find(
			(c) => c.lastTermination?.reason || (c.restartCount ?? 0) > 0
		);
		const container =
			containerName ?? crashed?.name ?? pod.containers?.[0]?.name ?? selectedContainer;
		crashLogsFor = `${pod.name}/${container}`;
		activeConsoleTab = 'logs';
		selectedPod = pod.name;
		selectedContainer = container;
		showPreviousLogs = true;
		logSource.resetPagination();
		logSource.refresh();
		revealConsole();
	}
</script>

<svelte:document bind:visibilityState={visibility} />

<div class="overview-board" style:--pods-sheet="{podSheet}px">
	<Grid>
		{#each cells as cell (cell)}
			{#if cell === 'errors'}
				<GridCell span={8} md={7} sm={6} fill>
					<ErrorsCard deploymentId={deployment.id} onopen={() => onSetTabMetrics('errors')} />
				</GridCell>
			{:else if cell === 'usage'}
				<GridCell span={4} md={5} sm={6} fill>
					<UsageCard
						cpu={deployment.totalCpuUsage}
						mem={deployment.totalMemoryUsage}
						cpuLimit={resourcePressure?.cpuLimit ?? null}
						memLimit={resourcePressure?.memLimit ?? null}
						cpuRatio={resourcePressure?.cpuRatio ?? null}
						memRatio={resourcePressure?.memRatio ?? null}
						history={usage}
						onopen={() => onSetTabMetrics('metrics')}
					/>
				</GridCell>
			{:else if cell === 'console'}
				<GridCell span={8} md={7} sm={6} class="main">
					<Console
						tabs={[
							{ id: 'logs', label: 'Logs' },
							...terminalTabs.map((t) => ({
								id: t.id,
								label: t.title || t.label,
								icon: SquareTerminal,
								closable: true,
								bell: t.bell
							}))
						]}
						bind:value={activeConsoleTab}
						bind:element={consoleRef}
						expanded={consoleExpanded}
						bind:animating={consoleAnimating}
						onexpand={onToggleConsoleExpand}
						onselect={(id) => {
							const t = terminalTabs.find((x) => x.id === id);
							if (t) t.bell = false;
						}}
						onclose={onCloseTerminalTab}
						height="auto"
						class="console-panel"
						notice={activeConsoleTab === 'logs' &&
						selectedPod &&
						!showPreviousLogs &&
						(podGone || logsPaused || logStream === 'down')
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
											value={sourceLabel}
											placeholder="Pick a pod"
										/>
									{/snippet}
									{#each deployment.pods ?? [] as pod (pod.name)}
										{#each pod.containers ?? [] as cont (cont.name)}
											{@const here = selectedPod === pod.name && selectedContainer === cont.name}
											{@const crashed =
												!!cont.lastTermination?.reason || (cont.restartCount ?? 0) > 0}
											<MenuItem
												icon={Boxes}
												checked={here && !showPreviousLogs}
												onclick={() => openCurrentLogs(pod, cont.name)}
											>
												{podLabel(pod.name)} / {cont.name}
											</MenuItem>
											{#if crashed}
												<MenuItem
													icon={SquareTerminal}
													checked={here && showPreviousLogs}
													description="Output from before the last crash"
													onclick={() => openCrashLogs(pod, cont.name)}
												>
													{podLabel(pod.name)} / {cont.name}
												</MenuItem>
											{/if}
										{/each}
									{/each}
								</Menu>
								{#if !showPreviousLogs}
									<Button
										shape="capsule"
										variant="ghost"
										size="sm"
										icon={logsPaused ? Play : Pause}
										label={logsPaused ? 'Resume logs' : 'Pause logs'}
										onclick={() => (logsPaused = !logsPaused)}
									/>
								{/if}
							{/if}

							<Menu placement="bottom-end">
								{#snippet trigger(attrs)}
									<Button
										shape="capsule"
										{...attrs}
										variant="secondary"
										size="sm"
										icon={SquareTerminal}
										disabled={shellCombos.length === 0}
										onclick={(e: MouseEvent) => {
											if (shellCombos.length === 1) {
												onOpenShell(shellCombos[0].podName, shellCombos[0].container);
												return;
											}
											(attrs as { onclick?: (e: Event) => void }).onclick?.(e);
										}}>Shell</Button
									>
								{/snippet}
								{#each shellCombos as combo (`${combo.podName}/${combo.container}`)}
									<MenuItem
										icon={SquareTerminal}
										onclick={() => onOpenShell(combo.podName, combo.container)}
									>
										{podLabel(combo.podName)} / {combo.container}
									</MenuItem>
								{/each}
							</Menu>

							<TerminalSettings />
						{/snippet}

						{#if activeConsoleTab === 'logs'}
							<LogViewer
								toolbar
								filename={selectedPod || 'logs'}
								lines={logSource.lines}
								loading={logSource.loading}
								loadingMore={logSource.loadingMore}
								error={logSource.error}
								onretry={() => logSource.refresh()}
								atStart={logSource.atStart}
								earlierFailed={logSource.earlierFailed}
								bind:scrolledUp={logsScrolledUp}
								onLoadEarlier={() => logSource.loadEarlier()}
							>
								{#snippet empty()}
									<EmptyState
										title={selectedPod ? 'No output yet' : 'No pod selected'}
										description={selectedPod ? undefined : 'Pick a pod to read its logs.'}
									>
										{#snippet icon()}<Icon icon={SquareTerminal} />{/snippet}
									</EmptyState>
								{/snippet}
							</LogViewer>
						{/if}
						{#each terminalTabs as ttab (ttab.id)}
							<PodTerminal
								podName={ttab.podName}
								namespace={deployment.namespace || 'default'}
								container={ttab.container}
								visible={consoleVisible && activeConsoleTab === ttab.id}
								resizeFrozen={consoleAnimating}
								sessionHandle={ttab.sessionHandle}
								onTitle={(title) => onTerminalTitle?.(ttab.id, title)}
								onBell={() => onTerminalBell?.(ttab.id)}
								onSession={(handle) => onTerminalSession?.(ttab.id, handle)}
							/>
						{/each}
					</Console>
				</GridCell>
			{:else}
				<GridCell span={4} md={5} sm={6} class="side">
					<PodsList
						bind:sheetHeight={podSheet}
						versions={podVersions}
						deploymentId={deployment.id}
						pods={activePods}
						warnings={deployment.warnings ?? []}
						replicas={deployment.replicas ?? 0}
						bind:scaleReplicas
						{scaling}
						{drift}
						{selectedPod}
						{podLabel}
						podHref={(name) =>
							`/${$page.params.orgSlug}/pods/${name}?namespace=${deployment?.namespace ?? 'default'}`}
						onScale={onScaleDeployment}
						onChange={onScaleChange}
						onSelect={(pod) => openCurrentLogs(pod)}
						onCrashLogs={(pod) => openCrashLogs(pod)}
						onShell={onOpenShell}
						onDelete={onDeletePod}
						onSimulated={onRefreshPods}
					/>
				</GridCell>
			{/if}
		{/each}
	</Grid>
</div>

{#snippet logsNotice()}
	{#if podGone}
		<StatusDot meta={statusMeta('neutral', 'Gone')} size={8} />
		<span>{podLabel(selectedPod)} is gone</span>
		{#if replacementPod}
			<Button
				shape="capsule"
				variant="secondary"
				size="sm"
				onclick={() => replacementPod && onSelectLogsPod(replacementPod)}
				>Show {podLabel(replacementPod)}</Button
			>
		{/if}
	{:else if logsPaused}
		<StatusDot meta={statusMeta('neutral', 'Paused')} size={8} />
		<span>Paused</span>
		<Button shape="capsule" variant="secondary" size="sm" onclick={() => (logsPaused = false)}
			>Resume</Button
		>
	{:else}
		<StatusDot meta={statusMeta('warning', 'Reconnecting', true)} size={8} />
		<span>Logs aren't updating</span>
		<Button shape="capsule" variant="secondary" size="sm" onclick={() => logStreamAttempt++}
			>Retry</Button
		>
	{/if}
{/snippet}
