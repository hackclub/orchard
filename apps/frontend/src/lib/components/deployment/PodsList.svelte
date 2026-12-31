<script lang="ts" module>
	export const lastSheet = { height: 0 };
</script>

<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { rowMotion } from '$lib/utils/rows.svelte';
	import {
		Boxes,
		Copy,
		Ellipsis,
		FileText,
		Minimize2,
		RotateCcw,
		SquareArrowOutUpRight,
		SquareTerminal,
		Trash2
	} from '@lucide/svelte';
	import {
		Button,
		EmptyState,
		Menu,
		MenuItem,
		MenuSeparator,
		Metric,
		StatusBadge,
		type StatusMeta,
		statusMeta,
		Widget,
		Stepper,
		IslandPill,
		IslandSheet,
		tip
	} from '@orchardlabs/ui';
	import { toasts } from '$lib/stores';
	import { formatCpu, formatMemory, humanizeWarning } from '$lib/utils/format';
	import type { Pod } from '$lib/types/deployment';
	import PodSimulator from './PodSimulator.svelte';
	import type { ClassifiedPod } from '$health';

	type PodWarning = { podName?: string; message: string };

	let {
		deploymentId,
		pods,
		warnings,
		replicas,
		scaleReplicas = $bindable(),
		scaling,
		drift,
		selectedPod,
		podLabel,
		podHref,
		onScale,
		onChange,
		onSelect,
		onCrashLogs,
		onShell,
		onDelete,
		onSimulated,
		versions = [],
		sheetHeight = $bindable(0)
	}: {
		deploymentId: string;
		pods: Pod[];
		warnings: PodWarning[];
		replicas: number;
		scaleReplicas: number;
		scaling: boolean;
		drift: { stopped: boolean; observed: number; desired: number } | null;
		selectedPod: string;
		podLabel: (name: string) => string;
		podHref: (name: string) => string;
		onScale: () => void;
		onChange: (value: number) => void;
		onSelect: (pod: Pod) => void;
		onCrashLogs: (pod: Pod) => void;
		onShell: (podName: string, container: string) => void;
		onDelete: (name: string) => void;
		onSimulated: () => void;
		versions?: ClassifiedPod[];
		sheetHeight?: number;
	} = $props();

	type PodState = { label: string; hint: string | null; meta: StatusMeta };

	const meta = statusMeta;

	const SHORT: Record<string, string> = {
		"Can't pull container image": 'Image pull failed',
		'Not ready for traffic': 'Not ready',
		'No available nodes': 'Waiting for room',
		"Couldn't place the pod on a node": 'Waiting for room',
		'Pod evicted': 'Evicted',
		'Health check failing': 'Failing health check',
		'App taking too long to start': 'Slow to start'
	};

	const STATUS_LABEL: Record<string, string> = {
		ready: 'Running',
		starting: 'Starting',
		scheduled: 'Starting',
		pending: 'Waiting to start',
		crashing: 'Crashing',
		terminating: 'Shutting down',
		failed: 'Stopped',
		succeeded: 'Finished'
	};

	const STATUS_HINT: Record<string, string> = {
		ready: 'Serving traffic',
		starting: 'Booting up',
		scheduled: 'Booting up',
		pending: 'Waiting for a place to run',
		terminating: 'Replaced by a newer pod'
	};

	function kindOf(status: string): StatusMeta['kind'] {
		if (status === 'ready' || status === 'succeeded') return 'success';
		if (status === 'crashing' || status === 'failed') return 'error';
		if (status === 'terminating') return 'neutral';
		return 'progress';
	}

	function stateOf(pod: Pod): PodState {
		const status = (pod.status ?? '').toLowerCase();
		const kind = kindOf(status);
		const pulse = kind === 'progress';
		if (status === 'ready' || status === 'terminating') {
			return {
				label: STATUS_LABEL[status],
				hint: STATUS_HINT[status],
				meta: meta(kind, STATUS_LABEL[status], pulse)
			};
		}
		const termination = pod.containers?.find((c) => c.lastTermination)?.lastTermination;
		if (termination?.reason === 'OOMKilled') {
			return {
				label: 'Out of memory',
				hint: humanizeWarning('OOMKilled')?.hint ?? null,
				meta: meta('error', 'Out of memory')
			};
		}
		const lines = warnings.filter((w) => w.podName === pod.name).map((w) => w.message);
		for (const line of lines) {
			const what = line.match(/(secret|configmap) "([^"]+)" not found/i);
			if (what) {
				const thing = what[1].toLowerCase() === 'secret' ? 'secret' : 'config';
				return {
					label: `Missing ${thing}`,
					hint: `Needs ${what[1].toLowerCase()} "${what[2]}", which doesn't exist.`,
					meta: meta('error', `Missing ${thing}`)
				};
			}
		}
		for (const line of lines) {
			const h = humanizeWarning(line);
			if (!h || h.severity === 'info') continue;
			const base = h.title.split(' — ')[0];
			const label = SHORT[base] ?? base;
			const tone = h.severity === 'warning' || kind === 'progress' ? 'warning' : 'error';
			return { label, hint: h.hint, meta: meta(tone, label) };
		}
		if (termination && termination.reason !== 'Completed') {
			const label =
				termination.exitCode != null ? `Exited with ${termination.exitCode}` : termination.reason;
			return { label, hint: null, meta: meta('error', label) };
		}
		const label =
			STATUS_LABEL[status] ?? (status ? status[0].toUpperCase() + status.slice(1) : 'Unknown');
		return { label, hint: STATUS_HINT[status] ?? null, meta: meta(kind, label, pulse) };
	}

	function uptime(start?: string | null) {
		if (!start) return null;
		const s = Math.max(0, Math.floor((Date.now() - new Date(start).getTime()) / 1000));
		const d = Math.floor(s / 86400);
		const h = Math.floor((s % 86400) / 3600);
		const m = Math.floor((s % 3600) / 60);
		if (d) return h ? `${d}d ${h}h` : `${d}d`;
		if (h) return m ? `${h}h ${m}m` : `${h}h`;
		return m ? `${m}m` : 'just now';
	}

	function reading(text: string): { value: string; unit?: string } {
		const parts = text.match(/^([\d.,]+)\s*(\D+)$/);
		return parts ? { value: parts[1], unit: parts[2] } : { value: text };
	}

	const RANK: Record<string, number> = {
		error: 0,
		warning: 1,
		progress: 2,
		neutral: 3,
		info: 3,
		success: 4
	};

	const rows = $derived(
		pods
			.map((pod) => {
				const state = stateOf(pod);
				const restarts = pod.restartCount ?? 0;
				const up = uptime(pod.startTime);
				const healthy = state.meta.kind === 'success' || state.meta.kind === 'neutral';
				const detail = healthy
					? up && `up ${up}`
					: restarts
						? `restarted ${restarts} ${restarts === 1 ? 'time' : 'times'}`
						: null;
				const usage =
					pod.cpuUsage != null && pod.cpuUsage > 0
						? `${formatCpu(pod.cpuUsage)} CPU, ${formatMemory(pod.memoryUsage)}`
						: null;
				const tip = [state.label, state.hint, detail, usage].filter(Boolean).join(' · ');
				const term = pod.containers?.find((c) => c.lastTermination)?.lastTermination;
				const exit = term
					? `${term.reason === 'OOMKilled' ? 'Out of memory' : term.reason}${term.exitCode != null ? ` (${term.exitCode})` : ''}`
					: null;
				return { pod, name: podLabel(pod.name), state, restarts, detail, tip, exit };
			})
			.sort((a, b) => (RANK[a.state.meta.kind] ?? 5) - (RANK[b.state.meta.kind] ?? 5))
	);

	type Row = (typeof rows)[number];
	const tallest = $derived(rows.find((r) => r.exit) ?? rows[0]);
	let reserve = $state<ResizeObserverSize[]>();
	$effect(() => {
		if (reserve) sheetHeight = lastSheet.height = reserve[0].blockSize;
	});

	const statsOf = (r?: Row) => [
		{ label: 'Uptime', ...reading(uptime(r?.pod.startTime) ?? '-') },
		{ label: 'CPU', ...reading(r?.pod.cpuUsage ? formatCpu(r.pod.cpuUsage) : '-') },
		{ label: 'Memory', ...reading(r?.pod.cpuUsage ? formatMemory(r.pod.memoryUsage) : '-') },
		{ label: 'Restarts', value: r?.restarts ?? 0 }
	];
	const versionMap = $derived(new Map(versions.map((v) => [v.name, v])));
	const versionOf = (name: string) => versionMap.get(name) ?? null;
	let scaleTimer: ReturnType<typeof setTimeout> | undefined;

	function queueScale(value: number) {
		onChange(value);
		clearTimeout(scaleTimer);
		scaleTimer = setTimeout(() => {
			if (value !== replicas) onScale();
		}, 700);
	}

	$effect(() => () => clearTimeout(scaleTimer));

	const problems = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const r of rows) {
			if (r.state.meta.kind === 'success' || r.state.meta.kind === 'neutral') continue;
			counts.set(r.state.label, (counts.get(r.state.label) ?? 0) + 1);
		}
		return [...counts].map(([label, n]) => `${n} ${label.toLowerCase()}`);
	});
	let openName = $state<string | null>(null);
	let sheet = $state<IslandSheet>();
	let acting = $state(false);
	const pills: Record<string, HTMLButtonElement | undefined> = $state({});
	const openRow = $derived(rows.find((r) => r.pod.name === openName) ?? null);

	$effect(() => {
		if (openName && !openRow) openName = null;
	});
	$effect(() => {
		void openName;
		return () => (acting = false);
	});

	function toneOf(kind: StatusMeta['kind']): 'ok' | 'warn' | 'bad' {
		if (kind === 'error') return 'bad';
		if (kind === 'warning' || kind === 'progress') return 'warn';
		return 'ok';
	}

	async function copyName(name: string) {
		await navigator.clipboard.writeText(name);
		toasts.add({ title: 'Pod name copied', color: 'success' });
	}

	const moves = rowMotion();
</script>

{#snippet podFace(r: Row)}
	{@const v = versionOf(r.pod.name)}
	<span class="pid">{r.name}</span>
	<span class="state">
		<StatusBadge
			meta={r.state.meta}
			tone={v?.version === 'new' && r.state.meta.kind === 'progress' ? 'deploy' : undefined}
			tooltip={r.state.hint ?? r.state.label}
		/>
	</span>
	{#if v?.version && v.revision}
		<span class="ver ver--{v.version}"
			>v{v.revision}{v.version === 'new'
				? ' new'
				: v.version === 'replaced'
					? ' replaced'
					: ''}</span
		>
	{/if}
	{#if r.pod.name === selectedPod}<span class="logs-tag">Logs</span>{/if}
{/snippet}

{#snippet details(r?: Row)}
	<div class="stats">
		{#each statsOf(r) as stat (stat.label)}
			<Metric size="sm" nowrap {...stat} />
		{/each}
	</div>
	{#if r?.exit}
		<div class="exit">
			<span>Last exit</span>
			<span class="exit-reason" {@attach tip(() => r.exit)}>{r.exit}</span>
		</div>
	{/if}
	{@const container = r?.pod.containers?.[0]?.name ?? ''}
	<div class="acts">
		<Button variant="secondary" size="sm" icon={FileText} onclick={() => r && onSelect(r.pod)}
			>Logs</Button
		>
		{#if r?.exit}
			<Button variant="secondary" size="sm" icon={RotateCcw} onclick={() => onCrashLogs(r.pod)}
				>Before crash</Button
			>
		{/if}
		<Button
			variant="secondary"
			size="sm"
			icon={SquareTerminal}
			disabled={r?.pod.status?.toLowerCase() !== 'ready' || !container}
			onclick={() => r && onShell(r.pod.name, container)}>Shell</Button
		>
	</div>
{/snippet}

{#snippet controls()}
	<Stepper
		bind:value={scaleReplicas}
		min={0}
		max={20}
		size="sm"
		suffix={scaleReplicas === 1 ? 'replica' : 'replicas'}
		label="Replicas"
		disabled={scaling}
		onchange={queueScale}
	/>
	{#if __ORCHARD_MOCK__}
		<PodSimulator {deploymentId} {podLabel} onchange={onSimulated} />
	{/if}
{/snippet}

<Widget title="Pods" meta={controls} fill class="pods">
	{#if rows.length}
		<Reveal>
			<ul class="islands" aria-label="Pods" {@attach moves.reflow}>
				{#each rows as r (r.pod.name)}
					<li in:moves.arrive out:moves.depart>
						<IslandPill
							bind:element={pills[r.pod.name]}
							tone={toneOf(r.state.meta.kind)}
							label="{r.name}, {r.state.label}"
							expanded={openName === r.pod.name}
							onclick={() => (openName = r.pod.name)}
						>
							{@render podFace(r)}
							{#if toneOf(r.state.meta.kind) !== 'ok'}
								{#if r.restarts}<span class="face-end face-end--tone">{r.restarts}×</span>{/if}
							{:else if r.pod.cpuUsage}
								<span class="face-end"
									>{formatCpu(r.pod.cpuUsage)} · {formatMemory(r.pod.memoryUsage)}</span
								>
							{/if}
						</IslandPill>
					</li>
				{/each}
			</ul>
		</Reveal>
	{:else}
		<Reveal>
			<EmptyState
				size="sm"
				title="No pods yet"
				description="Pods show up here once the first one is scheduled."
			>
				{#snippet icon()}<Boxes />{/snippet}
			</EmptyState>
		</Reveal>
	{/if}
	<div class="reserve" aria-hidden="true" inert bind:borderBoxSize={reserve}>
		<div class="sheet">
			<div class="sheet-head"></div>
			{@render details(tallest)}
		</div>
	</div>
	{#if openRow}
		{@const r = openRow}
		{@const tone = toneOf(r.state.meta.kind)}
		{#key r.pod.name}
			<IslandSheet
				bind:this={sheet}
				origin={pills[r.pod.name] ?? null}
				label={r.name}
				{tone}
				onclose={() => (openName = null)}
			>
				<div class="sheet">
					<div class="sheet-head">
						{@render podFace(r)}
						<span
							class="head-acts"
							role="presentation"
							onkeydown={(e) => {
								if (!acting || e.key !== 'Escape') return;
								e.stopPropagation();
								acting = false;
							}}
						>
							<Menu bind:open={acting} label="Actions for {r.name}">
								{#snippet trigger(props)}
									<Button
										{...props}
										variant="ghost"
										size="sm"
										icon={Ellipsis}
										label="Actions for {r.name}"
									/>
								{/snippet}
								<MenuItem icon={Copy} onclick={() => copyName(r.pod.name)}>Copy pod name</MenuItem>
								<MenuItem icon={SquareArrowOutUpRight} href={podHref(r.pod.name)}
									>Pod details</MenuItem
								>
								<MenuSeparator />
								<MenuItem icon={Trash2} danger onclick={() => onDelete(r.pod.name)}
									>Delete pod</MenuItem
								>
							</Menu>
							<Button
								variant="ghost"
								size="sm"
								icon={Minimize2}
								label="Close {r.name}"
								onclick={() => sheet?.close()}
							/>
						</span>
					</div>
					{@render details(r)}
				</div>
			</IslandSheet>
		{/key}
	{/if}
</Widget>

<style>
	.islands {
		display: flex;
		flex-direction: column;
		gap: var(--gap-related);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.pid {
		flex-shrink: 0;
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-footnote);
		font-weight: var(--weight-medium);
		text-box: trim-both cap alphabetic;
	}
	.state {
		display: flex;
		min-width: 0;
	}
	.ver {
		flex-shrink: 0;
		padding: 2px var(--space-2);
		border-radius: var(--radius-mark-sm);
		corner-shape: var(--corner-capsule);
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-micro);
		font-weight: var(--weight-medium);
		white-space: nowrap;
	}
	.ver--new {
		background: var(--status-deploy-bg);
		color: var(--status-deploy);
	}
	.ver--old {
		background: var(--bg-active);
		color: var(--text-muted);
	}
	.ver--replaced {
		color: var(--text-faint);
		text-decoration: line-through;
	}
	.logs-tag {
		flex-shrink: 0;
		padding: 2px var(--space-2);
		border-radius: var(--radius-mark);
		corner-shape: var(--corner-capsule);
		background: var(--bg-active);
		color: var(--island-muted);
		font-size: var(--text-micro);
		font-weight: var(--weight-medium);
	}
	.face-end {
		margin-left: auto;
		overflow: hidden;
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-caption);
		color: var(--island-muted);
		text-overflow: ellipsis;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
		--rond: var(--rond-data);
	}
	.face-end--tone {
		font-family: inherit;
		font-size: var(--text-footnote);
		font-weight: var(--weight-medium);
		color: var(--island-tone);
	}
	.reserve {
		opacity: 0;
		position: absolute;
		inset: 0 0 auto;
		padding: var(--card-pad);
		visibility: hidden;
	}
	.sheet {
		container: pod / inline-size;
		display: flex;
		flex: 1 0 auto;
		flex-direction: column;
		gap: var(--gap-row);
	}
	.sheet-head {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		min-height: var(--control-sm);
	}
	.sheet-head .pid {
		font-size: var(--text-callout);
	}
	.head-acts {
		display: flex;
		flex-shrink: 0;
		gap: var(--space-1);
		margin-left: auto;
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(4, minmax(max-content, 1fr));
		gap: var(--gap-row) var(--gap-related);
	}
	@container pod (width < 18rem) {
		.stats {
			column-gap: var(--space-1);
		}
	}
	@container pod (width < 16.5rem) {
		.stats {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	.exit {
		display: flex;
		align-items: baseline;
		gap: var(--gap-related);
		min-width: 0;
		color: var(--island-muted);
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
	}
	.exit-reason {
		min-width: 0;
		overflow: hidden;
		color: var(--island-tone);
		font-variant-numeric: tabular-nums;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: var(--gap-related);
	}
	.acts > :global(*) {
		flex: 1 1 auto;
	}
</style>
