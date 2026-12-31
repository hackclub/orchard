<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import {
    Button,
    Dialog,
    Dropdown,
    EmptyState,
    Field,
    Input,
    JobCard,
    ScheduleField,
    Skeleton,
    toasts,
    validateCron,
    type JobRunStatus,
    type JobSummary
  } from '@orchardlabs/ui';
  import { Plus, Timer } from 'lucide-svelte';
  import Shell from '../Shell.svelte';

  type Job = JobSummary & {
    id: string;
    projectName: string;
    recentRuns: NonNullable<JobSummary['recentRuns']>;
    next?: string;
  };

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  const PROJECTS = ['terra', 'Mercury', 'flavortown'];
  const RUN_MS = 3000;
  const MINUTE = 60_000;
  const opened = Date.now();

  const ago = (ms: number) => new Date(opened - ms).toISOString();
  const runsOf = (id: string, statuses: JobRunStatus[]) =>
    statuses.map((status, i) => {
      const number = 40 + statuses.length - i;
      return { id: `${id}-${number}`, number, status };
    });
  const lastRun = (status: JobRunStatus, ms: number) => ({
    status,
    startedAt: ago(ms + 48_000),
    finishedAt: ago(ms)
  });

  const seed = (): Job[] =>
    view === 'empty'
      ? []
      : [
          {
            id: 'nightly-sync',
            name: 'nightly-sync',
            description: 'Sync arcade scores from Airtable',
            projectName: 'terra',
            scheduleCron: '0 3 * * *',
            timeZone: 'America/New_York',
            enabled: false,
            lastRun: lastRun('failed', 540 * MINUTE),
            recentRuns: runsOf('nightly-sync', ['failed', 'succeeded', 'succeeded']),
            next: 'in 15h'
          },
          {
            id: 'weekly-digest',
            name: 'weekly-digest',
            description: 'Build and send the weekly newsletter',
            projectName: 'Mercury',
            scheduleCron: '0 14 * * 5',
            timeZone: 'UTC',
            enabled: true,
            lastRun: lastRun('succeeded', (4 * 24 * 60 + 1) * MINUTE),
            recentRuns: runsOf('weekly-digest', ['succeeded', 'succeeded', 'failed']),
            next: 'in 3d'
          },
          {
            id: 'prune-sessions',
            name: 'prune-sessions',
            projectName: 'flavortown',
            scheduleCron: '*/30 * * * *',
            timeZone: 'UTC',
            enabled: true,
            lastRun: lastRun('succeeded', 20_000),
            recentRuns: runsOf('prune-sessions', [
              'succeeded',
              'succeeded',
              'succeeded',
              'succeeded',
              'timed_out'
            ]),
            next: 'in 29m'
          }
        ];

  let jobs = $state(seed());
  let filter = $state('all');

  const projects = $derived([...new Set(jobs.map((job) => job.projectName))]);
  const project = $derived(projects.includes(filter) ? filter : 'all');
  const shown = $derived(
    project === 'all' ? jobs : jobs.filter((job) => job.projectName === project)
  );

  const timers = new Set<ReturnType<typeof setTimeout>>();
  onDestroy(() => timers.forEach(clearTimeout));

  function run(job: Job) {
    if (job.lastRun?.status === 'running') {
      toasts.add({ title: 'A run is already in progress', color: 'error' });
      return;
    }
    const number = (job.recentRuns[0]?.number ?? 0) + 1;
    const id = `${job.id}-${number}`;
    job.recentRuns = [{ id, number, status: 'running' as const }, ...job.recentRuns];
    job.lastRun = { status: 'running', startedAt: new Date().toISOString(), finishedAt: null };
    const timer = setTimeout(() => {
      timers.delete(timer);
      const current = jobs.find((other) => other.id === job.id) ?? job;
      current.recentRuns = current.recentRuns.map((other) =>
        other.id === id ? { ...other, status: 'succeeded' } : other
      );
      current.lastRun = {
        status: 'succeeded',
        startedAt: current.lastRun?.startedAt ?? null,
        finishedAt: new Date().toISOString()
      };
    }, RUN_MS);
    timers.add(timer);
  }

  function togglePause(job: Job) {
    job.enabled = !job.enabled;
    toasts.add({
      title: job.enabled ? 'Schedule resumed' : 'Schedule paused',
      color: 'success'
    });
  }

  function remove(job: Job) {
    const at = jobs.indexOf(job);
    jobs = jobs.filter((other) => other !== job);
    toasts.add({
      title: `Deleted "${job.name}"`,
      color: 'success',
      action: {
        label: 'Undo',
        onClick: () => {
          if (!jobs.some((other) => other.name === job.name)) jobs = jobs.toSpliced(at, 0, job);
        }
      }
    });
  }

  const blank = () => ({
    name: '',
    projectName: PROJECTS[0],
    command: '',
    scheduleCron: null as string | null
  });
  let creating = $state(false);
  let checked = $state(false);
  let draft = $state(blank());

  const nameError = $derived.by(() => {
    if (!draft.name.trim()) return 'Give the job a name';
    if (jobs.some((job) => job.name === draft.name.trim()))
      return 'Another job already has this name';
  });
  const commandError = $derived(draft.command.trim() ? undefined : 'Enter a command to run');

  function open() {
    draft = blank();
    checked = false;
    creating = true;
  }

  async function create(event: SubmitEvent) {
    event.preventDefault();
    if (!creating) return;
    const form = event.currentTarget as HTMLFormElement;
    checked = true;
    if (nameError || commandError || (draft.scheduleCron && validateCron(draft.scheduleCron))) {
      await tick();
      form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    const name = draft.name.trim();
    jobs = [
      {
        id: name,
        name,
        description: draft.command.trim(),
        projectName: draft.projectName,
        scheduleCron: draft.scheduleCron,
        enabled: true,
        lastRun: null,
        recentRuns: []
      },
      ...jobs
    ];
    filter = 'all';
    checked = false;
    creating = false;
    toasts.add({ title: `Created "${name}"`, color: 'success' });
  }
</script>

{#snippet projectFilter()}
  <Dropdown
    bind:value={() => project, (value) => (filter = value)}
    ariaLabel="Project"
    placement="bottom-end"
    options={[
      { value: 'all', label: 'All projects' },
      ...projects.map((name) => ({ value: name, label: name }))
    ]}
  />
{/snippet}

{#snippet list()}
  <div class="grid gap-3">
    {#each shown as job (job.id)}
      <JobCard
        {job}
        href="/screens/job"
        editHref="/screens/job?tab=settings"
        runHref={(run) => `/screens/job?tab=runs&run=${run.number}`}
        next={job.next}
        onrun={() => run(job)}
        ontogglepause={() => togglePause(job)}
        ondelete={() => remove(job)}
      />
    {/each}
  </div>
{/snippet}

<Shell active="jobs">
  <div class="mx-auto w-full max-w-[62rem] px-6 pt-8 pb-16">
    <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <h1 class="text-title-2 font-semibold text-fg">Jobs</h1>
      <div class="flex items-center gap-2.5">
        {#if view === 'loading'}
          <Skeleton>{@render projectFilter()}</Skeleton>
        {:else if view !== 'error' && projects.length > 1}
          {@render projectFilter()}
        {/if}
        {#if view !== 'error'}
          <Button variant="primary" disabled={view === 'loading'} onclick={open}>
            <Plus size={15} />
            New job
          </Button>
        {/if}
      </div>
    </div>

    {#if view === 'loading'}
      <div role="status" aria-label="Loading jobs">
        <Skeleton>{@render list()}</Skeleton>
      </div>
    {:else if view === 'error'}
      <EmptyState
        kind="error"
        title="Couldn't load jobs"
        description="Check your connection, then try again. Schedules keep running in the meantime."
        onretry={retry}
      />
    {:else if shown.length === 0}
      <div class="rounded-card border border-dashed border-edge-strong">
        <EmptyState
          title="No jobs yet"
          description="Scripts, commands and containers on a schedule or on demand."
        >
          {#snippet icon()}<Timer />{/snippet}
          <Button variant="primary" onclick={open}>New job</Button>
        </EmptyState>
      </div>
    {:else}
      {@render list()}
    {/if}
  </div>
</Shell>

<Dialog bind:open={creating} title="New job">
  <form id="new-job" class="grid gap-(--gap-field)" novalidate onsubmit={create}>
    <Field label="Name" error={checked ? nameError : undefined}>
      <Input placeholder="nightly-cleanup" bind:value={draft.name} />
    </Field>
    <Field label="Project">
      <Dropdown
        bind:value={draft.projectName}
        options={PROJECTS.map((name) => ({ value: name, label: name }))}
      />
    </Field>
    <Field label="Command" error={checked ? commandError : undefined}>
      <Input mono placeholder="bin/cleanup" bind:value={draft.command} />
    </Field>
    <div><ScheduleField bind:scheduleCron={draft.scheduleCron} /></div>
  </form>
  {#snippet footer()}
    <Button onclick={() => (creating = false)}>Cancel</Button>
    <Button variant="primary" type="submit" form="new-job">Create job</Button>
  {/snippet}
</Dialog>
