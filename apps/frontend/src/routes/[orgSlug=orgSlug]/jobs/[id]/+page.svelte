<script lang="ts">
	import NotesCard from '$lib/components/NotesCard.svelte';
	import Reveal from '$lib/components/Reveal.svelte';
	import { swap } from '$lib/utils/transitions';
	import { onDestroy } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { createQuery } from '@tanstack/svelte-query';
	import {
		FolderInput,
		Play,
		Pause,
		Square,
		Zap,
		History,
		SlidersHorizontal,
		Trash2
	} from '@lucide/svelte';
	import {
		apiFetch,
		toasts,
		subscribeOrgEvents,
		selectedOrganization,
		sseStatusFor
	} from '$lib/stores';
	import { queryClient } from '$lib/query';
	import { jobQueryOptions, jobRunsQueryOptions } from '$lib/queries/jobs';
	import {
		CellFacts,
		Alert,
		Button,
		Card,
		ConfirmDialog,
		EmptyState,
		Grid,
		GridCell,
		Icon,
		JobForm,
		List,
		ListRow,
		LiveDuration,
		PageHeader,
		PageLayout,
		ProgressTrack,
		RunHistoryStrip,
		ScheduleBadge,
		Skeleton,
		StatGroup,
		StepDots,
		Table,
		Tabs,
		draftError,
		tip,
		type TableColumn
	} from '@orchardlabs/ui';
	import MoveResourceModal from '$lib/components/MoveResourceModal.svelte';
	import { JobStatusBadge, draftToPayload, stepToDraft } from '$lib/components/jobs';
	import { overviewQueryOptions } from '$lib/queries/overview';
	import { formatRelativeTime } from '$lib/utils/format';
	import type { Job, JobRun, JobStepDraft } from '$lib/types/jobs';
	import type { PageData } from './$types';

	let { data } = $props<{ data: PageData }>();
	const orgSlug = $derived(data.orgSlug);
	const jobId = $derived(data.jobId);
	const orgId = $derived($selectedOrganization?.id ?? '');

	let sseStatusValue = $state<'connecting' | 'connected' | 'disconnected'>('connecting');
	let sseUnsubs: Array<() => void> = [];
	let subscribedOrgId: string | null = null;
	$effect(() => {
		if (!orgId || subscribedOrgId === orgId) return;
		sseUnsubs.forEach((u) => u());
		sseUnsubs = [
			subscribeOrgEvents(orgId, () => {}),
			sseStatusFor(orgId).subscribe((s) => (sseStatusValue = s))
		];
		subscribedOrgId = orgId;
	});
	onDestroy(() => sseUnsubs.forEach((u) => u()));

	const jobQuery = createQuery(() => ({
		...jobQueryOptions(jobId),
		enabled: !!jobId,
		refetchInterval: (query: { state: { data?: Job } }) => {
			const sseUp = sseStatusValue === 'connected';
			const lastRun = query.state.data?.lastRun ?? null;
			const active = lastRun && ['pending', 'running'].includes(lastRun.status);
			if (active) return sseUp ? 15_000 : 3_000;
			return sseUp ? false : 30_000;
		},
		refetchIntervalInBackground: true
	}));
	const job = $derived(jobQuery.data as Job | undefined);
	const activeRun = $derived(
		job?.lastRun && ['pending', 'running'].includes(job.lastRun.status) ? job.lastRun : null
	);

	const RUN_COLUMNS: TableColumn<JobRun>[] = [
		{ id: 'run', label: 'Run', width: 'minmax(3.5rem, 1fr)' },
		{ id: 'status', label: 'Status', width: 'clamp(7rem, 33cqi, 7.5rem)' },
		{ id: 'trigger', label: 'Trigger', width: 'minmax(0, 1.5fr)', from: 'sm' },
		{ id: 'started', label: 'Started', width: '7rem', from: 'sm' },
		{ id: 'duration', label: 'Duration', width: 'clamp(4.5rem, 23cqi, 10rem)' },
		{ id: 'steps', label: 'Steps', width: '5rem', from: 'md' },
		{ id: 'actions', width: 'max-content', align: 'end' }
	];
	const triggerName = (run: JobRun) =>
		run.trigger === 'cron' ? 'Schedule' : (run.triggeredBy?.name ?? 'Manual');

	const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
	const SAMPLE_RUNS: JobRun[] = [1, 2, 3, 4].map((n) => ({
		id: `sample-${n}`,
		number: 20 - n,
		status: 'succeeded',
		trigger: 'cron',
		startedAt: ago(n * 7_200_000),
		finishedAt: ago(n * 7_200_000 - 42_000),
		createdAt: ago(n * 7_200_000),
		jobId: 'sample',
		currentStepOrder: null,
		errorMessage: null,
		scheduledFor: null,
		triggeredBy: null,
		steps: [
			{
				id: `sample-step-${n}`,
				stepOrder: 0,
				name: 'Run',
				type: 'script',
				resolvedImage: null,
				command: null,
				status: 'succeeded',
				exitCode: 0,
				reason: null,
				logsTruncated: false,
				startedAt: null,
				finishedAt: null
			}
		]
	}));
	const SAMPLE: Job = {
		id: 'sample',
		name: 'nightly-cleanup',
		description: 'Clears out what is no longer needed',
		projectId: 'sample',
		projectName: 'Project name',
		scheduleCron: '0 2 * * *',
		timeZone: 'UTC',
		enabled: true,
		concurrencyPolicy: 'forbid',
		runTimeoutSeconds: 3600,
		lastRun: SAMPLE_RUNS[0],
		nextRunAt: new Date(Date.now() + 7_200_000).toISOString(),
		steps: [0, 1].map((n) => ({
			id: `sample-${n}`,
			stepOrder: n,
			name: 'Run',
			type: 'script' as const,
			deploymentId: null,
			image: null,
			command: null,
			script: 'node scripts/cleanup.js',
			scriptRuntime: null,
			envVars: [],
			cpuRequestMilli: null,
			memoryRequestBytes: null,
			timeoutSeconds: 3600,
			retries: 0
		})),
		createdAt: ago(86_400_000),
		updatedAt: ago(86_400_000)
	};

	const runsQuery = createQuery(() => ({
		...jobRunsQueryOptions(jobId),
		enabled: !!jobId
	}));

	let extraRuns = $state<JobRun[]>([]);
	let extraCursor = $state<string | null>(null);
	let loadingMore = $state(false);
	const runs = $derived.by(() => {
		const first = (runsQuery.data?.runs ?? []) as JobRun[];
		const seen = new Set(first.map((r) => r.id));
		return [...first, ...extraRuns.filter((r) => !seen.has(r.id))];
	});
	const nextCursor = $derived(
		extraCursor !== null ? extraCursor : (runsQuery.data?.nextCursor ?? null)
	);

	async function loadMore() {
		if (!nextCursor || loadingMore) return;
		loadingMore = true;
		try {
			const res = await apiFetch(`/apiv1/jobs/${jobId}/runs?cursor=${nextCursor}`);
			if (res.ok) {
				const pageData = await res.json();
				extraRuns = [...extraRuns, ...pageData.runs];
				extraCursor = pageData.nextCursor;
			}
		} finally {
			loadingMore = false;
		}
	}

	const overviewQuery = createQuery(() => ({
		...overviewQueryOptions(orgSlug),
		enabled: !!orgSlug
	}));
	const projectDeployments = $derived.by(() => {
		const projects = (overviewQuery.data?.projects ?? []) as Array<{
			id: string;
			deployments?: Array<{ id: string; name: string }>;
		}>;
		return projects.find((p) => p.id === job?.projectId)?.deployments ?? [];
	});

	const tabs = [
		{ id: 'overview', label: 'Overview', icon: Zap },
		{ id: 'runs', label: 'Runs', icon: History },
		{ id: 'settings', label: 'Settings', icon: SlidersHorizontal }
	];
	let activeTab = $state('overview');
	let tabInitialized = false;
	$effect(() => {
		if (tabInitialized) return;
		const wanted = $page.url.searchParams.get('tab');
		if (wanted && tabs.some((t) => t.id === wanted)) activeTab = wanted;
		tabInitialized = true;
	});

	let runningNow = $state(false);
	async function runNow() {
		if (runningNow) return;
		runningNow = true;
		try {
			const res = await apiFetch(`/apiv1/jobs/${jobId}/runs`, { method: 'POST' });
			if (res.status === 409) {
				toasts.add({ title: 'A run is already in progress', color: 'error' });
				return;
			}
			if (!res.ok) {
				const d = await res.json().catch(() => ({}));
				throw new Error(d.message || "Couldn't start run");
			}
			const run = await res.json();
			goto(`/${orgSlug}/jobs/${jobId}/runs/${run.id}`);
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : "Couldn't start run", color: 'error' });
		} finally {
			runningNow = false;
		}
	}

	let canceling = $state(false);
	async function cancelActiveRun() {
		if (activeRun) await cancelRun(activeRun.id);
	}

	async function cancelRun(runId: string) {
		if (canceling) return;
		canceling = true;
		try {
			const res = await apiFetch(`/apiv1/job-runs/${runId}/cancel`, { method: 'POST' });
			if (!res.ok) throw new Error("Couldn't cancel run");
			toasts.add({ title: 'Run canceled', color: 'success' });
			invalidateJob();
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : "Couldn't cancel", color: 'error' });
		} finally {
			canceling = false;
		}
	}

	async function togglePause() {
		if (!job) return;
		try {
			const res = await apiFetch(`/apiv1/jobs/${jobId}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ enabled: !job.enabled })
			});
			if (!res.ok) throw new Error("Couldn't update");
			invalidateJob();
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : 'Failed', color: 'error' });
		}
	}

	function invalidateJob() {
		queryClient.invalidateQueries({ queryKey: ['job', jobId] });
		queryClient.invalidateQueries({ queryKey: ['job-runs', jobId] });
		queryClient.invalidateQueries({ queryKey: ['jobs', orgId] });
		extraRuns = [];
		extraCursor = null;
	}

	// Settings form state, seeded from the job once (not while editing).
	let formSeeded = false;
	let editName = $state('');
	let editDescription = $state('');
	let editScheduleCron = $state<string | null>(null);
	let editConcurrency = $state<'allow' | 'forbid'>('forbid');
	let editSteps = $state<JobStepDraft[]>([]);
	let saving = $state(false);
	let settingsError = $state<string | null>(null);

	$effect(() => {
		if (formSeeded || !job?.steps) return;
		editName = job.name;
		editDescription = job.description ?? '';
		editScheduleCron = job.scheduleCron;
		editConcurrency = job.concurrencyPolicy;
		editSteps = job.steps.map(stepToDraft);
		formSeeded = true;
	});

	async function saveSettings() {
		settingsError = null;
		if (!editName.trim()) {
			settingsError = 'Give the job a name';
			return;
		}
		const stepsError = draftError(editSteps);
		if (stepsError) {
			settingsError = stepsError;
			return;
		}
		saving = true;
		try {
			const patch = await apiFetch(`/apiv1/jobs/${jobId}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					name: editName.trim(),
					description: editDescription.trim() || null,
					scheduleCron: editScheduleCron,
					concurrencyPolicy: editConcurrency
				})
			});
			if (!patch.ok) {
				const d = await patch.json().catch(() => ({}));
				throw new Error(d.message || "Couldn't save");
			}
			const stepsRes = await apiFetch(`/apiv1/jobs/${jobId}/steps`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ steps: draftToPayload(editSteps) })
			});
			if (!stepsRes.ok) {
				const d = await stepsRes.json().catch(() => ({}));
				throw new Error(d.message || "Couldn't save steps");
			}
			toasts.add({ title: 'Job saved', color: 'success' });
			formSeeded = false;
			invalidateJob();
		} catch (e) {
			settingsError = e instanceof Error ? e.message : "Couldn't save";
		} finally {
			saving = false;
		}
	}

	let deleteModalOpen = $state(false);
	let showMoveModal = $state(false);
	async function deleteJob() {
		try {
			const res = await apiFetch(`/apiv1/jobs/${jobId}`, { method: 'DELETE' });
			if (!res.ok) throw new Error("Couldn't delete");
			toasts.add({ title: `Deleted "${job?.name}"`, color: 'success' });
			goto(`/${orgSlug}/jobs`);
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : "Couldn't delete", color: 'error' });
		}
	}

	function relTime(iso: string | null | undefined): string {
		if (!iso) return '';
		return formatRelativeTime(new Date(iso));
	}

	function stepSummary(step: {
		type: string;
		command: string | null;
		image?: string | null;
		script?: string | null;
	}): string {
		if (step.type === 'script') {
			return (step.script ?? '').split('\n').find((l) => l.trim() && !l.startsWith('#!')) ?? '';
		}
		return step.command ?? step.image ?? '';
	}

	const KINDS = { script: 'Script', app: 'App command', image: 'Custom image' };
	const latestRun = $derived(runs.find((run) => run.id === job?.lastRun?.id));
	const spanOf = (from: string | null, to: string | null) =>
		from ? (to ? new Date(to).getTime() : Date.now()) - new Date(from).getTime() : 0;
	const shareOf = (from: string | null, to: string | null, longest: number) =>
		from ? Math.max(0.02, spanOf(from, to) / longest) : 0;
	const lengthOf = (from: string | null, to: string | null) => {
		const seconds = Math.max(0, Math.round(spanOf(from, to) / 1000));
		if (seconds < 60) return `${seconds}s`;
		const minutes = Math.floor(seconds / 60);
		if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
		return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
	};
	const failedIn = (status: string) => status === 'failed' || status === 'timed_out';
	const longestRun = $derived(
		Math.max(1, ...runs.map((run) => spanOf(run.startedAt, run.finishedAt)))
	);
	const longestStep = $derived(
		Math.max(1, ...(latestRun?.steps ?? []).map((step) => spanOf(step.startedAt, step.finishedAt)))
	);
</script>

<svelte:head>
	<title>{job?.name ?? 'Job'} · Orchard</title>
</svelte:head>

{#snippet facts(job: Job)}
	<span class="flex shrink-0 items-center gap-3">
		<ScheduleBadge scheduleCron={job.scheduleCron} timeZone={job.timeZone} enabled={job.enabled} />
		{#if job.scheduleCron && job.enabled && job.nextRunAt}
			<span class="text-callout text-muted">next {relTime(job.nextRunAt)}</span>
		{/if}
	</span>
{/snippet}

{#snippet head(job: Job, real = false)}
	{#snippet beside()}<span class="hidden @[40rem]:contents">{@render facts(job)}</span>{/snippet}
	{#snippet below()}<span class="contents @[40rem]:hidden">{@render facts(job)}</span>{/snippet}
	<PageHeader
		title={job.name}
		back={{ label: 'Jobs', href: `/${orgSlug}/jobs` }}
		description="{job.projectName}{job.description ? ` · ${job.description}` : ''}"
		badge={beside}
		meta={below}
		collapse="wrap"
	>
		{#snippet actions()}
			{#if job.scheduleCron}
				<Button
					variant="secondary"
					icon={job.enabled ? Pause : Play}
					disabled={!real}
					onclick={togglePause}
				>
					{job.enabled ? 'Pause' : 'Resume'}
				</Button>
			{/if}
			{#if activeRun}
				<Button icon={Square} variant="danger" loading={canceling} onclick={cancelActiveRun}>
					Cancel run
				</Button>
			{:else}
				<Button icon={Play} variant="primary" disabled={!real} loading={runningNow} onclick={runNow}
					>Run now</Button
				>
			{/if}
		{/snippet}
	</PageHeader>
{/snippet}

{#snippet tabBar()}
	<div class="flex min-w-0">
		<Tabs variant="toolbar" {tabs} bind:value={activeTab} />
	</div>
{/snippet}

{#snippet number(n: number)}
	<span class="w-4 text-center text-callout text-muted tabular-nums">{n}</span>
{/snippet}

{#snippet bar(share: number, status: string)}
	<span class="hidden w-16 shrink-0 @md:block" aria-hidden="true">
		<ProgressTrack
			value={share}
			tone={failedIn(status) ? 'error' : 'neutral'}
			working={status === 'running'}
		/>
	</span>
{/snippet}

{#snippet overview(job: Job, real = false)}
	{@const last = job.lastRun}
	{@const full = real ? latestRun : undefined}
	<Grid>
		<GridCell span={8} fill>
			<Card title="Latest run" flush>
				{#snippet actions()}
					{#if last}
						<JobStatusBadge status={last.status} />
						<Button size="sm" variant="ghost" href="/{orgSlug}/jobs/{jobId}/runs/{last.id}">
							View run
						</Button>
					{/if}
				{/snippet}
				{#if last}
					<div class="@container flex flex-col gap-3">
						<div
							class={[
								'flex items-end gap-4 px-(--card-pad)',
								!full?.steps?.length && 'pb-(--card-pad)'
							]}
						>
							<StatGroup
								class="flex-1"
								size="hero"
								label="Duration"
								value={['pending', 'running'].includes(last.status)
									? 'Running'
									: last.startedAt
										? lengthOf(last.startedAt, last.finishedAt)
										: null}
								missing="Did not start"
								detail="#{last.number} · {full
									? triggerName(full)
									: last.trigger === 'cron'
										? 'Schedule'
										: 'Manual'} · {relTime(last.startedAt ?? last.createdAt)}"
								tone={failedIn(last.status) ? 'error' : 'neutral'}
							/>
							{#if real && runs.length}
								<span class="hidden shrink-0 pb-1 @lg:flex">
									<RunHistoryStrip {runs} />
								</span>
							{/if}
						</div>
						{#if full?.errorMessage}
							<div class="px-(--card-pad)"><Alert tone="error">{full.errorMessage}</Alert></div>
						{/if}
						{#if full?.steps?.length}
							<List inset={false} label="Steps of run #{last.number}">
								{#each full.steps as step, i (step.id)}
									<ListRow title={step.name}>
										{#snippet leading()}{@render number(i + 1)}{/snippet}
										{#snippet titleSuffix()}
											{#if step.status !== 'succeeded'}<JobStatusBadge status={step.status} />{/if}
										{/snippet}
										{#snippet trailing()}
											{@render bar(
												shareOf(step.startedAt, step.finishedAt, longestStep),
												step.status
											)}
											<span class="min-w-12 text-right">
												<LiveDuration startedAt={step.startedAt} finishedAt={step.finishedAt} />
											</span>
										{/snippet}
									</ListRow>
								{/each}
							</List>
						{/if}
					</div>
				{:else}
					<EmptyState size="sm" title="No runs yet">
						{#snippet icon()}<Icon icon={History} />{/snippet}
					</EmptyState>
				{/if}
			</Card>
		</GridCell>
		<GridCell span={4} sm={6} fill>
			<Card title="Pipeline" flush>
				<List inset={false} label="Pipeline">
					{#each job.steps ?? [] as step, i (step.id)}
						<ListRow title={step.name} subtitle={stepSummary(step)} trailing={KINDS[step.type]}>
							{#snippet leading()}{@render number(i + 1)}{/snippet}
						</ListRow>
					{/each}
				</List>
			</Card>
		</GridCell>
	</Grid>
{/snippet}

{#snippet noRuns()}
	<EmptyState size="sm" title="No runs yet">
		{#snippet icon()}<Icon icon={History} />{/snippet}
		<Button size="sm" loading={runningNow} onclick={runNow}>Run now</Button>
	</EmptyState>
{/snippet}

{#snippet runTable()}
	<Table
		label="Runs"
		columns={RUN_COLUMNS}
		rows={runs}
		loading={jobQuery.isPending || runsQuery.isPending}
		sample={SAMPLE_RUNS}
		empty={noRuns}
		rowKey={(run) => run.id}
		rowHref={(run) => `/${orgSlug}/jobs/${jobId}/runs/${run.id}`}
		rowLabel={(run) => `Run #${run.number}`}
	>
		{#snippet cell(run, col)}
			{#if col.id === 'run'}
				<CellFacts
					facts={[
						{ text: triggerName(run), until: 'sm' },
						{ text: relTime(run.startedAt ?? run.createdAt), until: 'sm' }
					]}
					><span class="type-ident py-2">#{run.number}</span>{#snippet more()}<StepDots
							steps={run.steps ?? []}
						/>{/snippet}</CellFacts
				>
			{:else if col.id === 'status'}
				<JobStatusBadge status={run.status} />
			{:else if col.id === 'trigger'}
				<span class="min-w-0 truncate text-muted" {@attach tip(() => triggerName(run))}
					>{triggerName(run)}</span
				>
			{:else if col.id === 'started'}
				<span class="min-w-0 truncate text-muted" {@attach tip(() => run.startedAt ?? '')}
					>{relTime(run.startedAt ?? run.createdAt)}</span
				>
			{:else if col.id === 'duration'}
				<span class="flex min-w-0 items-center gap-3">
					<span class="hidden w-16 shrink-0 @3xl:block" aria-hidden="true">
						<ProgressTrack
							value={shareOf(run.startedAt, run.finishedAt, longestRun)}
							tone={failedIn(run.status) ? 'error' : 'neutral'}
							working={run.status === 'running'}
						/>
					</span>
					<LiveDuration startedAt={run.startedAt} finishedAt={run.finishedAt} />
				</span>
			{:else if col.id === 'steps'}
				<StepDots steps={run.steps ?? []} />
			{:else if ['pending', 'running'].includes(run.status)}
				<span class="flex @max-[21rem]:-mx-2"
					><Button variant="ghost" size="sm" onclick={() => cancelRun(run.id)}>Cancel</Button></span
				>
			{/if}
		{/snippet}
	</Table>
	{#if nextCursor}
		<div class="flex justify-center">
			<Button variant="secondary" size="sm" loading={loadingMore} onclick={loadMore}>
				Load more
			</Button>
		</div>
	{/if}
{/snippet}

{#if jobQuery.isPending}
	<PageLayout>
		{#snippet header()}
			<span class="sr-only" role="status">Loading job</span>
			<Skeleton>{@render head(SAMPLE)}</Skeleton>
			{@render tabBar()}
		{/snippet}
		{#if activeTab === 'overview'}
			<Skeleton>{@render overview(SAMPLE)}</Skeleton>
		{:else if activeTab === 'runs'}
			{@render runTable()}
		{:else}
			<Skeleton>
				<Grid>
					<GridCell span={8}>
						<JobForm
							name={SAMPLE.name}
							description=""
							scheduleCron={SAMPLE.scheduleCron}
							concurrencyPolicy="forbid"
							steps={(SAMPLE.steps ?? []).map(stepToDraft)}
							deployments={[]}
						/>
					</GridCell>
				</Grid>
			</Skeleton>
		{/if}
	</PageLayout>
{:else if !job}
	<PageLayout>
		<EmptyState
			kind="error"
			title="Job not found"
			description="It may have been deleted, or it couldn't be loaded."
			onretry={() => jobQuery.refetch()}
		>
			<Button variant="secondary" href="/{orgSlug}/jobs">Back to jobs</Button>
		</EmptyState>
	</PageLayout>
{:else}
	<PageLayout>
		{#snippet header()}
			{@render head(job, true)}
			{@render tabBar()}
		{/snippet}
		{#if activeTab === 'overview'}
			<div in:swap>{@render overview(job, true)}</div>
		{:else if activeTab === 'runs'}
			{#if runsQuery.isError && !runsQuery.data}
				<EmptyState
					kind="error"
					size="sm"
					title="Couldn't load runs"
					description={runsQuery.error?.message}
					onretry={() => runsQuery.refetch()}
				/>
			{:else}
				{@render runTable()}
			{/if}
		{:else if activeTab === 'settings'}
			<div in:swap>
				<Grid>
					<GridCell span={8}>
						<JobForm
							bind:name={editName}
							bind:description={editDescription}
							bind:scheduleCron={editScheduleCron}
							bind:concurrencyPolicy={editConcurrency}
							bind:steps={editSteps}
							deployments={projectDeployments}
						/>
						{#if settingsError}
							<Reveal>
								<Alert tone="error">{settingsError}</Alert>
							</Reveal>
						{/if}
						<div class="flex items-center gap-(--gap-related)">
							<Button variant="primary" loading={saving} onclick={saveSettings}>Save changes</Button
							>
						</div>

						<NotesCard
							endpoint={`/apiv1/jobs/${jobId}/notes`}
							notes={job?.notes ?? null}
							onSaved={(updated) => queryClient.setQueryData(['job', jobId], updated)}
						/>

						<Card
							title="Move this job"
							description="Move this job to another project in this organization."
						>
							{#snippet actions()}
								<Button
									icon={FolderInput}
									variant="secondary"
									onclick={() => (showMoveModal = true)}
								>
									Move job
								</Button>
							{/snippet}
						</Card>

						<Card
							title="Delete this job"
							description="Removes the schedule and every run in its history."
						>
							{#snippet actions()}
								<Button icon={Trash2} variant="danger" onclick={() => (deleteModalOpen = true)}>
									Delete job
								</Button>
							{/snippet}
						</Card>
					</GridCell>
				</Grid>
			</div>
		{/if}
	</PageLayout>
{/if}

<ConfirmDialog
	bind:open={deleteModalOpen}
	title="Delete job?"
	description={`This permanently deletes "${job?.name ?? ''}" and its run history.`}
	confirmLabel="Delete job"
	onconfirm={deleteJob}
	oncancel={() => {}}
/>
{#if job && ($selectedOrganization?.id ?? job.organizationId)}
	<MoveResourceModal
		bind:open={showMoveModal}
		resourceType="job"
		resourceId={job.id}
		resourceName={job.name}
		organizationId={$selectedOrganization?.id ?? job.organizationId}
		currentProjectId={job.projectId}
		onmoved={(moved) => {
			toasts.add({
				color: 'success',
				title: `Moved ${moved?.name ?? job.name} to ${moved?.projectSlug ?? 'destination project'}`
			});
			void queryClient.invalidateQueries({ queryKey: ['job', job.id] });
		}}
	/>
{/if}
