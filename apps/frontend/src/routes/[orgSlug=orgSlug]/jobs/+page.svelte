<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { onDestroy } from 'svelte';
	import { goto } from '$app/navigation';
	import { createQuery } from '@tanstack/svelte-query';
	import { EllipsisVertical, Pause, Pencil, Play, Plus, Timer, Trash2 } from '@lucide/svelte';
	import {
		apiFetch,
		toasts,
		subscribeOrgEvents,
		selectedOrganization,
		sseStatusFor
	} from '$lib/stores';
	import { queryClient } from '$lib/query';
	import { jobsQueryOptions } from '$lib/queries/jobs';
	import {
		Button,
		ConfirmDialog,
		Dropdown,
		EmptyState,
		Icon,
		List,
		ListRow,
		LiveDuration,
		Menu,
		MenuItem,
		PageHeader,
		PageLayout,
		RunHistoryStrip,
		Skeleton,
		StatusBadge,
		describeCron,
		runStatus,
		timeAgo
	} from '@orchardlabs/ui';
	import { formatRelativeTime } from '$lib/utils/format';
	import type { Job } from '$lib/types/jobs';
	import type { PageData } from './$types';

	let { data } = $props<{ data: PageData }>();
	const orgSlug = $derived(data.orgSlug);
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

	const jobsQuery = createQuery(() => ({
		...jobsQueryOptions(orgId),
		enabled: !!orgId,
		refetchInterval: (query: { state: { data?: Job[] } }) => {
			const sseUp = sseStatusValue === 'connected';
			const hasActive = (query.state.data ?? []).some(
				(j) => j.lastRun && ['pending', 'running'].includes(j.lastRun.status)
			);
			if (hasActive) return sseUp ? 15_000 : 3_000;
			return sseUp ? false : 30_000;
		},
		refetchIntervalInBackground: true
	}));

	const SAMPLE: Job[] = [1, 2, 3].map((n) => ({
		id: `sample-${n}`,
		name: 'nightly-cleanup',
		description: n < 3 ? 'Clears out what is no longer needed' : null,
		projectId: 'sample',
		projectName: 'Project',
		scheduleCron: '0 2 * * *',
		timeZone: 'UTC',
		enabled: true,
		concurrencyPolicy: 'forbid',
		runTimeoutSeconds: 3600,
		stepCount: 1,
		stepSummaries: [{ name: 'Run', type: 'script' }],
		lastRun: {
			id: `sample-run-${n}`,
			number: 12,
			status: 'succeeded',
			trigger: 'cron',
			startedAt: new Date(Date.now() - 7_200_000).toISOString(),
			finishedAt: new Date(Date.now() - 7_160_000).toISOString(),
			createdAt: new Date(Date.now() - 7_200_000).toISOString()
		},
		recentRuns: Array.from({ length: 12 }, (_, i) => ({
			id: `sample-run-${n}-${i}`,
			number: i + 1,
			status: 'succeeded' as const,
			startedAt: new Date(Date.now() - (12 - i) * 7_200_000).toISOString(),
			finishedAt: new Date(Date.now() - (12 - i) * 7_200_000 + 40_000).toISOString()
		})),
		nextRunAt: new Date(Date.now() + 7_200_000).toISOString(),
		createdAt: '2025-01-01T00:00:00.000Z',
		updatedAt: '2025-01-01T00:00:00.000Z'
	}));

	const jobs = $derived((jobsQuery.data ?? []) as Job[]);
	const loading = $derived(jobsQuery.isPending);

	let projectFilter = $state('all');
	const projectOptions = $derived.by(() => {
		const map = new Map<string, string>();
		for (const j of jobs) {
			if (j.projectId && j.projectName) map.set(j.projectId, j.projectName);
		}
		return Array.from(map, ([id, name]) => ({ id, name }));
	});
	const visibleJobs = $derived(
		projectFilter === 'all' ? jobs : jobs.filter((j) => j.projectId === projectFilter)
	);

	let runningNowId = $state<string | null>(null);
	async function runNow(job: Job) {
		if (runningNowId) return;
		runningNowId = job.id;
		try {
			const res = await apiFetch(`/apiv1/jobs/${job.id}/runs`, { method: 'POST' });
			if (res.status === 409) {
				toasts.add({ title: 'A run is already in progress', color: 'error' });
				return;
			}
			if (!res.ok) {
				const d = await res.json().catch(() => ({}));
				throw new Error(d.message || "Couldn't start run");
			}
			const run = await res.json();
			goto(`/${orgSlug}/jobs/${job.id}/runs/${run.id}`);
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : "Couldn't start run", color: 'error' });
		} finally {
			runningNowId = null;
		}
	}

	async function togglePause(job: Job) {
		try {
			const res = await apiFetch(`/apiv1/jobs/${job.id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ enabled: !job.enabled })
			});
			if (!res.ok) throw new Error("Couldn't update job");
			toasts.add({
				title: job.enabled ? 'Schedule paused' : 'Schedule resumed',
				color: 'success'
			});
			queryClient.invalidateQueries({ queryKey: ['jobs', orgId] });
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : 'Failed', color: 'error' });
		}
	}

	let deleteTarget = $state<Job | null>(null);
	let deleteModalOpen = $state(false);
	async function deleteJob() {
		const target = deleteTarget;
		if (!target) return;
		try {
			const res = await apiFetch(`/apiv1/jobs/${target.id}`, { method: 'DELETE' });
			if (!res.ok) throw new Error("Couldn't delete job");
			toasts.add({ title: `Deleted "${target.name}"`, color: 'success' });
			queryClient.invalidateQueries({ queryKey: ['jobs', orgId] });
		} catch (e) {
			toasts.add({ title: e instanceof Error ? e.message : "Couldn't delete", color: 'error' });
		} finally {
			deleteTarget = null;
		}
	}

	const scheduleOf = (job: Job) => {
		if (!job.scheduleCron) return 'Manual only';
		const words = describeCron(job.scheduleCron, job.timeZone);
		if (!job.enabled) return `${words}, paused`;
		return job.nextRunAt ? `${words}, next ${formatRelativeTime(new Date(job.nextRunAt))}` : words;
	};
	const aboutOf = (job: Job) =>
		[scheduleOf(job), job.projectName, job.description].filter(Boolean).join(' · ');
	const isActive = (job: Job) =>
		!!job.lastRun && ['pending', 'running'].includes(job.lastRun.status);
</script>

<svelte:head>
	<title>Jobs · Orchard</title>
</svelte:head>

{#snippet row(job: Job)}
	<ListRow title={job.name} subtitle={aboutOf(job)} href="/{orgSlug}/jobs/{job.id}" pinned presence>
		{#snippet titleSuffix()}
			{#if job.lastRun}
				<StatusBadge variant="plain" meta={runStatus(job.lastRun.status)} />
			{/if}
		{/snippet}
		{#snippet trailing()}
			<span class="flex max-w-full min-w-0 items-center gap-4">
				{#if job.recentRuns?.length}
					<span class="flex shrink-0 @xl:hidden"><RunHistoryStrip runs={job.recentRuns} /></span>
					<span class="hidden min-w-0 shrink @xl:flex [&_a]:pointer-events-auto">
						<RunHistoryStrip
							runs={job.recentRuns}
							href={(run) => `/${orgSlug}/jobs/${job.id}/runs/${run.id}`}
						/>
					</span>
				{/if}
				<span class="w-20 shrink-0 tabular-nums">
					{#if job.lastRun && isActive(job)}
						<LiveDuration startedAt={job.lastRun.startedAt} />
					{:else if job.lastRun}
						{timeAgo(job.lastRun.finishedAt ?? job.lastRun.createdAt)}
					{:else}
						Never run
					{/if}
				</span>
			</span>
		{/snippet}
		{#snippet actions()}
			<Button
				variant="ghost"
				size="sm"
				icon={Play}
				loading={runningNowId === job.id}
				onclick={() => runNow(job)}>Run</Button
			>
			<Menu label="Actions for {job.name}">
				{#snippet trigger(props)}
					<Button
						{...props}
						variant="ghost"
						size="sm"
						icon={EllipsisVertical}
						label="Actions for {job.name}"
					/>
				{/snippet}
				{#if job.scheduleCron}
					<MenuItem icon={job.enabled ? Pause : Play} onclick={() => togglePause(job)}>
						{job.enabled ? 'Pause schedule' : 'Resume schedule'}
					</MenuItem>
				{/if}
				<MenuItem icon={Pencil} href="/{orgSlug}/jobs/{job.id}?tab=settings">Edit</MenuItem>
				<MenuItem
					icon={Trash2}
					danger
					onclick={() => {
						deleteTarget = job;
						deleteModalOpen = true;
					}}>Delete</MenuItem
				>
			</Menu>
		{/snippet}
	</ListRow>
{/snippet}

<PageLayout>
	{#snippet header()}
		<PageHeader title="Jobs" collapse={false}>
			{#snippet actions()}
				{#if projectOptions.length > 1}
					<Dropdown
						bind:value={projectFilter}
						placement="bottom-end"
						options={[
							{ value: 'all', label: 'All projects' },
							...projectOptions.map((p) => ({ value: p.id, label: p.name }))
						]}
					/>
				{/if}
				<Button variant="primary" href="/{orgSlug}/jobs/new">
					<Icon icon={Plus} text="body" />
					New job
				</Button>
			{/snippet}
		</PageHeader>
	{/snippet}

	<div class="@container @max-xl:[&_.row]:py-2!">
		{#if loading}
			<span class="sr-only" role="status">Loading jobs</span>
			<Skeleton>
				<List label="Jobs">
					{#each SAMPLE as job (job.id)}
						{@render row(job)}
					{/each}
				</List>
			</Skeleton>
		{:else if jobsQuery.isError && !jobsQuery.data}
			<EmptyState
				kind="error"
				title="Couldn't load jobs"
				description={jobsQuery.error?.message}
				onretry={() => jobsQuery.refetch()}
			/>
		{:else if jobs.length === 0}
			<EmptyState
				title="No jobs yet"
				description="Scripts, commands and containers on a schedule or on demand."
			>
				{#snippet icon()}<Icon icon={Timer} />{/snippet}
				<Button variant="primary" href="/{orgSlug}/jobs/new">New job</Button>
			</EmptyState>
		{:else if visibleJobs.length === 0}
			<EmptyState
				kind="filtered"
				title="No jobs in this project"
				clearLabel="Show all projects"
				onclear={() => (projectFilter = 'all')}
			/>
		{:else}
			<Reveal>
				<List label="Jobs">
					{#each visibleJobs as job (job.id)}
						{@render row(job)}
					{/each}
				</List>
			</Reveal>
		{/if}
	</div>
</PageLayout>

<ConfirmDialog
	bind:open={deleteModalOpen}
	title="Delete job?"
	description={`This permanently deletes "${deleteTarget?.name ?? ''}" and its run history.`}
	confirmLabel="Delete job"
	onconfirm={deleteJob}
	oncancel={() => (deleteTarget = null)}
/>
