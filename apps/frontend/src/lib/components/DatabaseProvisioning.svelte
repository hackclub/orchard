<script lang="ts">
	import { presence } from '$lib/utils/transitions';
	import { onMount, onDestroy } from 'svelte';
	import { Check, X, Loader2, Database, ChevronDown, TriangleAlert } from '@lucide/svelte';
	import { apiFetch, selectedOrganization, subscribeOrgEvents } from '$lib/stores';
	import {
		Alert,
		Button,
		EmptyState,
		Progress,
		Skeleton,
		StatusDot,
		statusMeta,
		tip,
		Icon
	} from '@orchardlabs/ui';

	import { errorMessage } from './database/recovery';

	type StepStatus = 'pending' | 'running' | 'done' | 'error';
	interface Step {
		id: string;
		label: string;
		description: string;
		status: StepStatus;
		detail?: string;
	}
	interface KEvent {
		type: string;
		reason: string;
		message: string;
		kind?: string;
		name?: string;
		count?: number;
		lastTimestamp?: string | null;
	}
	interface Provisioning {
		databaseId: string;
		status: string;
		mode: string;
		done: boolean;
		failed: boolean;
		phase?: string;
		hasImport: boolean;
		importStatus?: 'pending' | 'running' | 'completed' | 'failed';
		importLogs?: string;
		steps: Step[];
		events: KEvent[];
		pod?: {
			name?: string;
			phase?: string;
			waiting?: { reason?: string; message?: string } | null;
		} | null;
		importPod?: { name?: string; phase?: string; status?: string } | null;
	}

	interface Props {
		dbId: string;
		dbName: string;
		onDone?: () => void;
	}
	let { dbId, dbName, onDone }: Props = $props();

	const SAMPLE_STEPS: Step[] = [
		{ id: 'volume', label: 'Storage', description: 'Reserving the volume', status: 'pending' },
		{ id: 'pod', label: 'Database server', description: 'Starting PostgreSQL', status: 'pending' },
		{ id: 'ready', label: 'Ready', description: 'Accepting connections', status: 'pending' }
	];

	let data = $state<Provisioning | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let logsOpen = $state(true);
	let warningsOpen = $state(true);
	let logsRef: HTMLPreElement | null = $state(null);
	let pollTimer: ReturnType<typeof setTimeout> | null = null;
	let prevLogsLen = 0;
	let firedDone = false;

	async function fetchOnce() {
		try {
			const r = await apiFetch(`/apiv1/databases/${dbId}/provisioning`);
			if (!r.ok) {
				error = await errorMessage(r, 'Try again in a moment.');
				return;
			}
			const j = (await r.json()) as Provisioning;
			data = j;
			error = null;
			if (j.done && !firedDone) {
				firedDone = true;
				onDone?.();
			}
		} catch (e) {
			error = e instanceof Error ? e.message : 'Try again in a moment.';
		} finally {
			loading = false;
		}
	}

	async function retry() {
		loading = true;
		await fetchOnce();
		scheduleNext();
	}

	function scheduleNext() {
		if (pollTimer) clearTimeout(pollTimer);
		if (data?.done) return;
		pollTimer = setTimeout(async () => {
			await fetchOnce();
			scheduleNext();
		}, 10_000);
	}

	let fetchQueued = false;

	function queueFetch() {
		if (fetchQueued || data?.done) return;
		fetchQueued = true;
		setTimeout(async () => {
			fetchQueued = false;
			await fetchOnce();
		}, 250);
	}

	onMount(() => {
		fetchOnce().then(scheduleNext);
	});
	onDestroy(() => {
		if (pollTimer) clearTimeout(pollTimer);
	});

	$effect(() => {
		const orgId = $selectedOrganization?.id;
		if (!orgId) return;
		return subscribeOrgEvents(orgId, (ev) => {
			if (ev.type === 'database.changed' && ev.id === dbId) queueFetch();
		});
	});

	$effect(() => {
		const logs = data?.importLogs ?? '';
		if (logs.length > prevLogsLen && logsRef) {
			setTimeout(() => {
				if (logsRef) logsRef.scrollTop = logsRef.scrollHeight;
			}, 0);
		}
		prevLogsLen = logs.length;
	});

	// Plain-English title + hint for the most common kubelet/controller messages
	// we see during DB provisioning. Falls back to the raw text when nothing
	// matches.
	function humanizeWarning(reason: string, msg: string): { title: string; hint: string } | null {
		const r = (reason || '').toLowerCase();
		const m = `${reason ?? ''} ${msg ?? ''}`;
		if (r === 'failedscheduling' || /0\/\d+ nodes are available/i.test(m)) {
			if (/unbound immediate persistentvolumeclaim/i.test(m)) {
				return {
					title: 'Waiting for storage to be ready',
					hint: 'The database is waiting for its volume. This usually takes a few seconds.'
				};
			}
			if (/insufficient (cpu|memory)/i.test(m)) {
				return {
					title: 'No node has enough free CPU or memory',
					hint: 'Lower the database resources, or free up capacity.'
				};
			}
			if (/taint|toleration|nodeselector|node\(s\) didn't match/i.test(m)) {
				return {
					title: 'No node matches the scheduling rules',
					hint: 'Node selectors or taints exclude every node. Check your node labels and taints.'
				};
			}
			return {
				title: "Couldn't find a node for the database",
				hint: 'Kubernetes keeps retrying. If this continues, free up capacity or loosen the scheduling rules.'
			};
		}
		if (
			r === 'failedattachvolume' ||
			r === 'failedmount' ||
			/failed to attach volume|failed to mount/i.test(m)
		) {
			return {
				title: "Couldn't attach the storage volume",
				hint: 'The volume may still be detaching from another node. This usually clears within a minute.'
			};
		}
		if (r === 'provisioningfailed' || /failed to provision volume/i.test(m)) {
			return {
				title: 'Storage provisioning failed',
				hint: "The storage provider couldn't create the volume. Check your storage capacity and provider."
			};
		}
		if (/imagepullbackoff|errimagepull|failed to pull image/i.test(m)) {
			return {
				title: "Couldn't pull the Postgres image",
				hint: 'The registry is unreachable or the tag is missing. Kubernetes keeps retrying.'
			};
		}
		if (/back-?off.*restarting failed container/i.test(m) || /crashloopbackoff/i.test(m)) {
			return {
				title: 'Postgres container keeps crashing on startup',
				hint: 'Check the logs below for the error. Common causes are a corrupt data directory, bad initdb parameters or a failed import.'
			};
		}
		if (/oomkilled|out of memory/i.test(m)) {
			return {
				title: 'Postgres ran out of memory',
				hint: "Raise the database's memory request, or reduce shared_buffers and work_mem."
			};
		}
		if (/secret.*not found|configmap.*not found/i.test(m)) {
			return {
				title: 'A secret or config is missing',
				hint: "The database needs something that doesn't exist yet. This usually clears on its own during creation."
			};
		}
		if (/dnsconfig|dns/i.test(m) && /fail/i.test(m)) {
			return {
				title: 'DNS lookups inside the pod are failing',
				hint: 'Internal DNS is unreachable. The import may not be able to reach the source database.'
			};
		}
		if (/connection refused|could not connect to server/i.test(m)) {
			return {
				title: "Can't reach the source database",
				hint: "Orchard can't reach the host in the migration URL, or the source server is rejecting the connection."
			};
		}
		if (/password authentication failed|role .* does not exist/i.test(m)) {
			return {
				title: 'The source database rejected the credentials',
				hint: 'Check the user and password in the migration URL.'
			};
		}
		return null;
	}

	// Collapse identical (reason + message) warnings into a single row with
	// a count, like the deployment notifications panel.
	const warnings = $derived.by(() => {
		const raw = (data?.events ?? []).filter((e) => e.type === 'Warning');
		const grouped = new Map<string, KEvent & { count: number }>();
		for (const w of raw) {
			const key = `${w.reason}::${w.message}`;
			const prev = grouped.get(key);
			if (prev) {
				prev.count = (prev.count ?? 1) + (w.count || 1);
				const prevTs = prev.lastTimestamp ? new Date(prev.lastTimestamp).getTime() : 0;
				const curTs = w.lastTimestamp ? new Date(w.lastTimestamp).getTime() : 0;
				if (curTs > prevTs) prev.lastTimestamp = w.lastTimestamp;
			} else {
				grouped.set(key, { ...w, count: w.count || 1 });
			}
		}
		return Array.from(grouped.values()).sort((a, b) => {
			const tA = a.lastTimestamp ? new Date(a.lastTimestamp).getTime() : 0;
			const tB = b.lastTimestamp ? new Date(b.lastTimestamp).getTime() : 0;
			return tB - tA;
		});
	});

	let expandedWarningRaw = $state<Set<string>>(new Set());
	function toggleWarningRaw(id: string) {
		if (expandedWarningRaw.has(id)) expandedWarningRaw.delete(id);
		else expandedWarningRaw.add(id);
		expandedWarningRaw = new Set(expandedWarningRaw);
	}
	const overallStatus = $derived.by(() => {
		if (!data) return 'loading';
		if (data.failed) return 'failed';
		if (data.done) return 'ready';
		return 'provisioning';
	});
	const completedCount = $derived(data?.steps.filter((s) => s.status === 'done').length ?? 0);
	const totalCount = $derived(data?.steps.length ?? 0);

	function relTime(ts?: string | null): string {
		if (!ts) return '';
		const s = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
		if (s < 60) return `${s}s ago`;
		const m = Math.floor(s / 60);
		if (m < 60) return `${m}m ago`;
		const h = Math.floor(m / 60);
		if (h < 24) return `${h}h ago`;
		return `${Math.floor(h / 24)}d ago`;
	}
</script>

{#snippet stepList(steps: Step[])}
	<div class="prov-steps">
		{#each steps as step (step.id)}
			<div class="prov-step prov-step-{step.status}">
				<div class="prov-step-icon" data-status={step.status}>
					{#if step.status === 'done'}
						<Icon icon={Check} text="footnote" />
					{:else if step.status === 'error'}
						<Icon icon={X} text="footnote" />
					{:else if step.status === 'running'}
						<Icon icon={Loader2} text="footnote" class="animate-spin" />
					{:else}
						<StatusDot meta={statusMeta('neutral', 'Pending')} size={8} />
					{/if}
				</div>
				<div class="prov-step-body">
					<div class="prov-step-label">{step.label}</div>
					<div class="prov-step-desc">{step.description}</div>
					{#if step.detail}
						<div class="prov-step-detail" class:prov-step-detail-error={step.status === 'error'}>
							{step.detail}
						</div>
					{/if}
				</div>
			</div>
		{/each}
	</div>
{/snippet}

<div class="prov">
	<div class="prov-header">
		<div class="prov-title-row">
			<div class="prov-icon" data-status={overallStatus}>
				{#if overallStatus === 'ready'}
					<Icon icon={Check} text="body" />
				{:else if overallStatus === 'failed'}
					<Icon icon={X} text="body" />
				{:else}
					<Icon icon={Database} text="body" />
				{/if}
			</div>
			<div class="prov-title-text">
				<h1 class="prov-title" {@attach tip(() => dbName)}>{dbName}</h1>
				<div class="prov-subtitle">
					{#if overallStatus === 'ready'}
						Database is ready
					{:else if overallStatus === 'failed'}
						Provisioning failed. See details below
					{:else if data?.hasImport}
						Provisioning database & migrating data
					{:else}
						Provisioning database
					{/if}
					{#if data?.phase}<span class="prov-phase">· {data.phase}</span>{/if}
				</div>
			</div>
		</div>

		<div class="prov-progress">
			<div class="prov-bar">
				<Progress
					label="Steps done"
					labelHidden
					value={completedCount}
					max={totalCount}
					tone={data?.failed ? 'error' : 'neutral'}
				/>
			</div>
			<span class="prov-count">{completedCount} / {totalCount}</span>
		</div>
	</div>

	{#snippet retryStatus()}
		<Button variant="secondary" size="sm" {loading} onclick={retry}>Try again</Button>
	{/snippet}

	{#if loading && !data}
		<Skeleton>{@render stepList(SAMPLE_STEPS)}</Skeleton>
	{:else if error && !data}
		<EmptyState
			kind="error"
			title="Couldn't load provisioning status"
			description={error}
			onretry={retry}
		/>
	{:else if data}
		{#if error}
			<Alert tone="error" title="Couldn't refresh the status" actions={retryStatus}>
				{error}
			</Alert>
		{/if}
		{@render stepList(data.steps)}

		{#if data.hasImport && (data.importLogs || data.importPod)}
			<div class="prov-panel">
				<button class="prov-panel-header" onclick={() => (logsOpen = !logsOpen)} type="button">
					<Icon
						icon={ChevronDown}
						text="footnote"
						class="prov-chev"
						style={logsOpen ? '' : 'transform: rotate(-90deg)'}
					/>
					<span class="prov-panel-title">Migration logs</span>
					{#if data.importPod?.phase}
						<span
							class="prov-pill prov-pill-{data.importStatus === 'failed'
								? 'error'
								: data.importStatus === 'completed'
									? 'done'
									: 'running'}"
						>
							{data.importPod.phase}
						</span>
					{/if}
					{#if data.importPod?.name}
						<span class="prov-panel-sub" {@attach tip(() => data?.importPod?.name)}
							>{data.importPod.name}</span
						>
					{/if}
				</button>
				{#if logsOpen}
					<pre in:presence out:presence class="prov-logs" bind:this={logsRef}>{data.importLogs ||
							'Waiting for migration job to start…'}</pre>
				{/if}
			</div>
		{/if}

		{#if warnings.length > 0}
			<div class="prov-panel prov-panel-warning">
				<button
					class="prov-panel-header"
					onclick={() => (warningsOpen = !warningsOpen)}
					type="button"
				>
					<Icon
						icon={ChevronDown}
						text="footnote"
						class="prov-chev"
						style={warningsOpen ? '' : 'transform: rotate(-90deg)'}
					/>
					<Icon icon={TriangleAlert} text="footnote" class="prov-warn-head-icon" />
					<span class="prov-panel-title">Warning</span>
					<span class="prov-panel-sub">
						{warnings.length}
						{warnings.length === 1 ? 'issue' : 'issues'} from Kubernetes
					</span>
				</button>
				{#if warningsOpen}
					<div in:presence out:presence class="prov-warnings">
						{#each warnings.slice(0, 25) as w (`${w.reason}::${w.message}`)}
							{@const wid = `${w.reason}::${w.message}`}
							{@const human = humanizeWarning(w.reason, w.message)}
							{@const rawOpen = expandedWarningRaw.has(wid)}
							<div class="prov-warn">
								<div class="prov-warn-icon" aria-hidden="true">
									<Icon icon={TriangleAlert} text="body" />
								</div>
								<div class="prov-warn-body">
									<div class="prov-warn-head-row">
										{#if human && !rawOpen}
											<span class="prov-warn-title">{human.title}</span>
										{:else}
											<span class="prov-warn-title">{w.reason}</span>
										{/if}
										{#if w.count && w.count > 1}
											<span class="prov-warn-count">×{w.count}</span>
										{/if}
										<span class="prov-warn-time">{relTime(w.lastTimestamp)}</span>
									</div>
									{#if w.kind && w.name}
										<div class="prov-warn-kind">{w.kind}/{w.name}</div>
									{/if}
									{#if human && !rawOpen}
										<p class="prov-warn-hint">{human.hint}</p>
									{:else}
										<p class="prov-warn-raw">{w.message}</p>
									{/if}
									{#if human}
										<button
											type="button"
											class="prov-warn-toggle"
											onclick={() => toggleWarningRaw(wid)}
										>
											{rawOpen ? 'Hide original message' : 'View original message'}
										</button>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		{/if}
	{/if}
</div>

<style>
	.prov {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.prov-header {
		display: flex;
		flex-direction: column;
		gap: var(--gap-field);
	}

	.prov-title-row {
		display: flex;
		align-items: center;
		gap: var(--gap-card);
		min-width: 0;
	}

	.prov-title-text {
		min-width: 0;
	}

	.prov-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: calc(var(--radius-tile) * var(--corner-scale));
		corner-shape: var(--corner);
		background-color: color-mix(in srgb, var(--color-primary-600) 14%, transparent);
		color: var(--color-primary-600);
	}
	.prov-icon[data-status='ready'] {
		background-color: color-mix(in srgb, var(--online-indicator) 18%, transparent);
		color: var(--online-indicator);
	}
	.prov-icon[data-status='failed'] {
		background-color: color-mix(in srgb, var(--error-text-color) 18%, transparent);
		color: var(--error-text-color);
	}

	.prov-title {
		margin: 0;
		font-size: var(--text-title-3);
		line-height: var(--lh-title-3);
		font-weight: var(--weight-semibold);
		color: var(--text-default);
		overflow-x: clip;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.prov-subtitle {
		margin-top: 2px;
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		color: var(--text-muted);
	}

	.prov-phase {
		margin-left: var(--space-1);
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
	}

	.prov-progress {
		display: flex;
		align-items: center;
		gap: var(--gap-row);
	}

	.prov-bar {
		flex: 1;
		min-width: 0;
	}

	.prov-count {
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		color: var(--text-muted);
	}

	.prov-steps {
		display: flex;
		flex-direction: column;
		overflow: hidden;
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-surface);
		box-shadow: var(--shadow-raised);
	}

	.prov-step {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: var(--gap-card);
		padding: var(--space-3) var(--space-4);
		border-bottom: 1px solid color-mix(in srgb, var(--border-default) 50%, transparent);
	}
	.prov-step:last-child {
		border-bottom: none;
	}
	.prov-step-running {
		background-color: color-mix(in srgb, var(--color-primary-600) 5%, transparent);
	}
	.prov-step-error {
		background-color: color-mix(in srgb, var(--error-text-color) 7%, transparent);
	}

	.prov-step-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: var(--radius-pill);
		flex-shrink: 0;
		margin-top: 2px;
	}
	.prov-step-icon[data-status='done'] {
		background-color: var(--online-indicator);
		color: white;
	}
	.prov-step-icon[data-status='error'] {
		background-color: var(--error-text-color);
		color: white;
	}
	.prov-step-icon[data-status='running'] {
		color: var(--color-primary-600);
	}
	.prov-step-icon[data-status='pending'] {
		background-color: transparent;
	}

	.prov-step-label {
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		font-weight: var(--weight-semibold);
		color: var(--text-default);
	}

	.prov-step-desc {
		margin-top: 2px;
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		color: var(--text-muted);
	}

	.prov-step-detail {
		margin-top: var(--space-2);
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		color: var(--text-default);
		background-color: color-mix(in srgb, var(--border-default) 40%, transparent);
		padding: var(--space-2) var(--space-2);
		border-radius: calc((var(--radius-card) - var(--card-pad)) * var(--corner-scale));
		corner-shape: var(--corner);
		white-space: pre-wrap;
		word-break: break-word;
	}
	.prov-step-detail-error {
		color: var(--error-text-color);
		background-color: color-mix(in srgb, var(--error-text-color) 10%, transparent);
	}

	.prov-panel {
		overflow: hidden;
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-surface);
		box-shadow: var(--shadow-raised);
	}
	.prov-panel-warning {
		box-shadow:
			0 0 0 1px color-mix(in srgb, var(--away-indicator) 40%, var(--border-default)),
			0 1px 2px rgb(0 0 0 / 0.04);
	}

	.prov-panel-header {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		width: 100%;
		padding: var(--space-3) var(--space-4);
		background: transparent;
		border: none;
		border-bottom: 1px solid var(--border-default);
		cursor: pointer;
		color: var(--text-default);
		font-family: inherit;
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		text-align: left;
	}
	@media (hover: hover) and (pointer: fine) {
		.prov-panel-header:hover {
			background-color: color-mix(in srgb, var(--border-default) 30%, transparent);
		}
	}

	.prov-chev {
		color: var(--text-muted);
		transition: transform var(--spring-snap-duration) var(--spring-snap);
	}

	.prov-panel-title {
		font-weight: var(--weight-semibold);
	}

	.prov-panel-sub {
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		color: var(--text-muted);
		margin-left: auto;
		min-width: 0;
		overflow-x: clip;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.prov-pill {
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		font-weight: var(--weight-semibold);
		padding: 2px var(--space-2);
		border-radius: var(--radius-pill);
	}
	.prov-pill-done {
		background-color: color-mix(in srgb, var(--online-indicator) 18%, transparent);
		color: var(--online-indicator);
	}
	.prov-pill-running {
		background-color: color-mix(in srgb, var(--color-primary-600) 18%, transparent);
		color: var(--color-primary-600);
	}
	.prov-pill-error {
		background-color: color-mix(in srgb, var(--error-text-color) 18%, transparent);
		color: var(--error-text-color);
	}

	.prov-logs {
		margin: 0;
		padding: var(--space-3) var(--space-4);
		max-height: 22rem;
		overflow-y: auto;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: var(--text-caption);
		line-height: 1.5;
		color: var(--text-default);
		white-space: pre-wrap;
		word-break: break-word;
		background-color: color-mix(in srgb, var(--border-default) 25%, transparent);
	}

	.prov-warnings {
		display: flex;
		flex-direction: column;
		padding: var(--space-1) 0;
	}

	.prov-warn {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: var(--gap-row);
		padding: var(--space-3) var(--space-4);
		border-bottom: 1px solid color-mix(in srgb, var(--border-default) 50%, transparent);
	}
	.prov-warn:last-child {
		border-bottom: none;
	}

	.prov-warn-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: calc(var(--radius-tile) * var(--corner-scale));
		corner-shape: var(--corner);
		background-color: color-mix(in srgb, var(--away-indicator) 15%, transparent);
		color: var(--away-indicator);
		flex-shrink: 0;
	}

	.prov-warn-body {
		display: flex;
		flex-direction: column;
		gap: var(--gap-hint);
		min-width: 0;
	}

	.prov-warn-head-row {
		display: flex;
		align-items: baseline;
		gap: var(--gap-related);
		flex-wrap: wrap;
	}

	.prov-warn-title {
		font-size: var(--text-footnote);
		line-height: var(--lh-footnote);
		font-weight: var(--weight-semibold);
		color: var(--text-default);
	}

	.prov-warn-kind {
		overflow-wrap: anywhere;
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		color: var(--text-muted);
	}

	.prov-warn-count {
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		padding: 1px var(--space-2);
		border-radius: var(--radius-pill);
		background-color: color-mix(in srgb, var(--away-indicator) 18%, transparent);
		color: var(--away-indicator);
		font-weight: var(--weight-semibold);
	}

	.prov-warn-time {
		margin-left: auto;
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		color: var(--text-muted);
	}

	.prov-warn-hint {
		margin: 2px 0 0;
		font-size: var(--text-caption);
		line-height: 1.45;
		color: var(--text-default);
		opacity: 0.78;
		word-break: break-word;
	}

	.prov-warn-raw {
		margin: 2px 0 0;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		font-size: var(--text-caption);
		line-height: 1.45;
		color: var(--text-default);
		opacity: 0.85;
		white-space: pre-wrap;
		word-break: break-word;
	}

	.prov-warn-toggle {
		align-self: flex-start;
		margin-top: var(--space-2);
		font-size: var(--text-micro);
		line-height: var(--lh-micro);
		font-weight: var(--weight-semibold);
		padding: 2px var(--space-2);
		border-radius: var(--radius-mark);
		corner-shape: var(--corner-capsule);
		border: 1px solid color-mix(in srgb, var(--border-default) 80%, transparent);
		background: transparent;
		color: var(--text-muted);
		cursor: pointer;
		transition:
			background-color var(--fade-color) var(--curve-out),
			color var(--fade-color) var(--curve-out);
	}
	@media (hover: hover) and (pointer: fine) {
		.prov-warn-toggle:hover {
			background-color: color-mix(in srgb, var(--border-default) 40%, transparent);
			color: var(--text-default);
		}
	}

	:global(.prov-warn-head-icon) {
		color: var(--away-indicator);
	}
</style>
