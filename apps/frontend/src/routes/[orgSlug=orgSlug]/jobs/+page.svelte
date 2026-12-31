<script lang="ts">
	import Reveal from '$lib/components/Reveal.svelte';
	import { carries } from '$lib/utils/shared-parts';
	import { group, stagger } from '@orchardlabs/ui/motion';
	import { rowMotion } from '$lib/utils/rows.svelte';
	import { onDestroy } from 'svelte';
	import { goto } from '$app/navigation';
	import { createQuery } from '@tanstack/svelte-query';
	import { Plus, Timer } from '@lucide/svelte';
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
		JobCard,
		Skeleton,
		Icon
	} from '@orchardlabs/ui';
	import { formatRelativeTime } from '$lib/utils/format';
	import { motionStagger } from '$lib/utils/motion.svelte';
	import type { Job } from '$lib/types/jobs';
	import type { PageData } from './$types';
	import './jobs-page.css';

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

	const moves = rowMotion();
</script>

<svelte:head>
	<title>Jobs · Orchard</title>
</svelte:head>

{#snippet card(job: Job)}
	<JobCard
		{job}
		href="/{orgSlug}/jobs/{job.id}"
		editHref="/{orgSlug}/jobs/{job.id}?tab=settings"
		runHref={(run) => `/${orgSlug}/jobs/${job.id}/runs/${run.id}`}
		next={job.nextRunAt ? formatRelativeTime(new Date(job.nextRunAt)) : undefined}
		starting={runningNowId === job.id}
		onrun={() => runNow(job)}
		ontogglepause={() => togglePause(job)}
		ondelete={() => {
			deleteTarget = job;
			deleteModalOpen = true;
		}}
	/>
{/snippet}

<div class="jobs-page page-measure">
	<div class="jobs-page-header">
		<div>
			<h1 class="jobs-page-title">Jobs</h1>
		</div>
		<div class="jobs-page-header-actions">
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
		</div>
	</div>

	{#if loading}
		<span class="sr-only" role="status">Loading jobs</span>
		<Skeleton>
			<div class="jobs-list">
				{#each SAMPLE as job (job.id)}
					<div>{@render card(job)}</div>
				{/each}
			</div>
		</Skeleton>
	{:else if jobsQuery.isError && !jobsQuery.data}
		<EmptyState
			kind="error"
			title="Couldn't load jobs"
			description={jobsQuery.error?.message}
			onretry={() => jobsQuery.refetch()}
		/>
	{:else}
		{#if jobs.length === 0}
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
				<div class="jobs-list" {@attach stagger()} {@attach moves.reflow} {@attach group('dim')}>
					{#each visibleJobs as job (job.id)}
						<div
							in:moves.arrive
							out:moves.depart
							{@attach carries(`/${orgSlug}/jobs/${job.id}`, { name: '.title > .name' })}
						>
							{@render card(job)}
						</div>
					{/each}
				</div>
			</Reveal>
		{/if}
	{/if}
</div>

<ConfirmDialog
	bind:open={deleteModalOpen}
	title="Delete job?"
	description={`This permanently deletes "${deleteTarget?.name ?? ''}" and its run history.`}
	confirmLabel="Delete job"
	onconfirm={deleteJob}
	oncancel={() => (deleteTarget = null)}
/>
