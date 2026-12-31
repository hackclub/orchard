<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import {
    Alert,
    Button,
    Card,
    CommandSnippet,
    ConfirmDialog,
    Dialog,
    Dropdown,
    EmptyState,
    Field,
    JobForm,
    LiveDuration,
    ScheduleBadge,
    Skeleton,
    StatusBadge,
    StepDots,
    StepLogs,
    StepPipeline,
    Table,
    Tabs,
    draftError,
    emptyStepDraft,
    runStatus,
    timeAgo,
    toasts,
    validateCron,
    type JobRunStatus,
    type JobStepDraft,
    tip
  } from '@orchardlabs/ui';
  import {
    ArrowLeft,
    CalendarClock,
    FolderInput,
    History,
    Pause,
    Play,
    SlidersHorizontal,
    Square,
    Trash2,
    Zap
  } from 'lucide-svelte';
  import Shell from '../Shell.svelte';

  type Tab = 'overview' | 'runs' | 'settings';
  type RunStep = {
    stepOrder: number;
    name: string;
    type: JobStepDraft['type'];
    summary: string;
    status: JobRunStatus;
    startedAt: string | null;
    finishedAt: string | null;
    exitCode: number | null;
    logs: string;
  };
  type Run = {
    id: string;
    number: number;
    status: JobRunStatus;
    trigger: string;
    startedAt: string;
    finishedAt: string | null;
    error?: string;
    steps: RunStep[];
  };

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  const SECOND = 1000;
  const DAY = 86_400_000;
  const LINE_MS = 700;
  const PROJECTS = ['terra', 'Mercury', 'flavortown'];
  const DEPLOYMENTS = [
    { id: 'mailer', name: 'mailer' },
    { id: 'mercury-web', name: 'mercury-web' }
  ];
  const TABS = [
    { id: 'overview' as const, label: 'Overview', icon: Zap },
    { id: 'runs' as const, label: 'Runs', icon: History },
    { id: 'settings' as const, label: 'Settings', icon: SlidersHorizontal }
  ];
  const NARROW = 640;
  const COLUMNS = [
    { id: 'run', label: 'Run', width: 'minmax(3rem, 0.6fr)' },
    { id: 'status', label: 'Status', width: 'minmax(6.75rem, 1.4fr)' },
    { id: 'trigger', label: 'Trigger' },
    { id: 'started', label: 'Started', width: 'minmax(4.25rem, 1fr)' },
    { id: 'duration', label: 'Duration' },
    { id: 'steps', label: 'Steps', width: 'minmax(2.5rem, 0.8fr)' }
  ];
  const WIDE_ONLY = ['trigger', 'duration'];
  const opened = Date.now();

  const outputOf = (name: string) => [`starting ${name}`, 'processed 1284 records in 2.3s', 'done'];
  const FAILED_OUTPUT = [
    'starting send',
    'fetching records...',
    'Error: request to api.airtable.com failed, reason: ECONNRESET',
    'exiting with code 1'
  ];

  const seedSteps = (): JobStepDraft[] =>
    ['render', 'send'].map((name) => ({
      ...emptyStepDraft('app'),
      name,
      deploymentId: 'mailer',
      command: `bin/${name}-digest`
    }));

  const summaryOf = (step: JobStepDraft) =>
    step.type === 'image'
      ? step.image
      : step.type === 'script'
        ? `${step.scriptRuntime} script`
        : step.command;

  const nameOf = (step: JobStepDraft, i: number) => step.name.trim() || `step-${i + 1}`;

  function pastRun(number: number, days: number, trigger: string, failed = false): Run {
    const start = opened - days * DAY - 60 * SECOND;
    const at = (seconds: number) => new Date(start + seconds * SECOND).toISOString();
    return {
      id: `run-${number}`,
      number,
      status: failed ? 'failed' : 'succeeded',
      trigger,
      startedAt: at(0),
      finishedAt: at(48),
      error: failed ? 'Step "send" exited with code 1' : undefined,
      steps: [
        {
          stepOrder: 0,
          name: 'render',
          type: 'app',
          summary: 'bin/render-digest',
          status: 'succeeded',
          startedAt: at(0),
          finishedAt: at(18),
          exitCode: 0,
          logs: outputOf('render').join('\n')
        },
        {
          stepOrder: 1,
          name: 'send',
          type: 'app',
          summary: 'bin/send-digest',
          status: failed ? 'failed' : 'succeeded',
          startedAt: at(18),
          finishedAt: at(48),
          exitCode: failed ? 1 : 0,
          logs: (failed ? FAILED_OUTPUT : outputOf('send')).join('\n')
        }
      ]
    };
  }

  const seed = (): Run[] =>
    view === 'empty'
      ? []
      : [
          pastRun(43, 4, 'Schedule'),
          pastRun(42, 11, 'Alfie Doe'),
          pastRun(41, 18, 'Schedule', true)
        ];
  const firstTab = (): Tab => (view === 'empty' ? 'runs' : 'overview');

  let job = $state({
    name: 'weekly-digest',
    description: 'Build and send the weekly newsletter',
    project: 'Mercury',
    scheduleCron: '0 14 * * 5' as string | null,
    enabled: true,
    next: 'in 3d',
    concurrencyPolicy: 'forbid' as 'allow' | 'forbid',
    steps: seedSteps()
  });
  let runs = $state(seed());
  let tab = $state<Tab>(firstTab());
  let openId = $state<string | null>(null);
  let expanded = $state(-1);
  let deleted = $state(false);

  let width = $state(NARROW);

  const columns = $derived(
    width < NARROW ? COLUMNS.filter((column) => !WIDE_ONLY.includes(column.id)) : COLUMNS
  );
  const latest = $derived(runs[0]);
  const active = $derived(runs.find((run) => run.status === 'running'));
  const shown = $derived(runs.find((run) => run.id === openId));
  const ready = $derived(view === 'filled' || view === 'empty');

  onMount(() => {
    const params = new URLSearchParams(location.search);
    const wanted = TABS.find((item) => item.id === params.get('tab'));
    if (wanted) tab = wanted.id;
    const run = runs.find((item) => String(item.number) === params.get('run'));
    if (run) openRun(run);
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(timer));

  const now = () => new Date().toISOString();

  function openRun(run: Run) {
    tab = 'runs';
    openId = run.id;
    const step = run.steps.find(({ status }) => status === 'running' || status === 'failed');
    expanded = step?.stepOrder ?? -1;
  }

  function runNow() {
    if (active) return;
    const number = (latest?.number ?? 0) + 1;
    const id = `run-${number}`;
    runs = [
      {
        id,
        number,
        status: 'running',
        trigger: 'Alfie Doe',
        startedAt: now(),
        finishedAt: null,
        steps: job.steps.map((step, i) => ({
          stepOrder: i,
          name: nameOf(step, i),
          type: step.type,
          summary: summaryOf(step),
          status: 'pending' as const,
          startedAt: null,
          finishedAt: null,
          exitCode: null,
          logs: ''
        }))
      },
      ...runs
    ];
    openRun(runs[0]);
    advance(id, 0);
  }

  function advance(id: string, index: number) {
    const run = runs.find((item) => item.id === id);
    if (!run) return;
    const step = run.steps[index];
    if (!step) {
      run.status = 'succeeded';
      run.finishedAt = now();
      toasts.add({ title: `Run #${run.number} succeeded`, color: 'success' });
      return;
    }
    step.status = 'running';
    step.startedAt = now();
    expanded = index;
    const lines = outputOf(step.name);
    const write = (count: number) => {
      timer = setTimeout(() => {
        if (count < lines.length) {
          step.logs = lines.slice(0, count + 1).join('\n');
          write(count + 1);
          return;
        }
        step.status = 'succeeded';
        step.finishedAt = now();
        step.exitCode = 0;
        advance(id, index + 1);
      }, LINE_MS);
    };
    write(0);
  }

  function cancel() {
    if (!active) return;
    clearTimeout(timer);
    for (const step of active.steps) {
      if (step.status === 'running') {
        step.status = 'canceled';
        step.finishedAt = now();
      } else if (step.status === 'pending') step.status = 'skipped';
    }
    active.finishedAt = now();
    toasts.add({ title: `Run #${active.number} canceled`, color: 'success' });
    active.status = 'canceled';
  }

  function togglePause() {
    job.enabled = !job.enabled;
    toasts.add({
      title: job.enabled ? 'Schedule resumed' : 'Schedule paused',
      color: 'success'
    });
  }

  const copyOf = () => ({
    name: job.name,
    description: job.description,
    scheduleCron: job.scheduleCron,
    concurrencyPolicy: job.concurrencyPolicy,
    steps: $state.snapshot(job.steps)
  });
  let draft = $state(copyOf());
  let settingsError = $state<string | null>(null);

  function save() {
    settingsError = !draft.name.trim()
      ? 'Give the job a name'
      : ((draft.scheduleCron ? validateCron(draft.scheduleCron) : null) ?? draftError(draft.steps));
    if (settingsError) return;
    const rescheduled = draft.scheduleCron !== job.scheduleCron;
    Object.assign(job, $state.snapshot(draft), {
      name: draft.name.trim(),
      description: draft.description.trim(),
      next: rescheduled ? '' : job.next
    });
    toasts.add({ title: 'Job saved', color: 'success' });
  }

  let moving = $state(false);
  let target = $state(PROJECTS[0]);

  function openMove() {
    target = PROJECTS.find((name) => name !== job.project) ?? PROJECTS[0];
    moving = true;
  }

  function move() {
    const from = job.project;
    job.project = target;
    moving = false;
    toasts.add({
      title: `Moved ${job.name} to ${target}`,
      color: 'success',
      action: { label: 'Undo', onClick: () => (job.project = from) }
    });
  }

  let deleting = $state(false);

  function remove() {
    clearTimeout(timer);
    deleted = true;
    openId = null;
    toasts.add({ title: `Deleted "${job.name}"`, color: 'success' });
  }
</script>

{#snippet runBadge(status: JobRunStatus)}
  <StatusBadge meta={runStatus(status)} />
{/snippet}

{#snippet noRuns()}
  <EmptyState title="No runs yet" description="Each run shows up here with its steps and logs.">
    <Button variant="primary" onclick={runNow}>Run now</Button>
  </EmptyState>
{/snippet}

<Shell active="jobs">
  <div class="@container mx-auto w-full max-w-[62rem] px-6 pt-8 pb-16" bind:clientWidth={width}>
    {#if shown}
      <div class="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div class="min-w-0">
          <Button variant="ghost" size="sm" icon={ArrowLeft} onclick={() => (openId = null)}>
            {job.name}
          </Button>
          <div class="flex flex-wrap items-center gap-3">
            <h1 class="text-title-2 font-semibold text-fg">Run #{shown.number}</h1>
            {@render runBadge(shown.status)}
          </div>
          <div class="mt-1 flex flex-wrap gap-x-3 text-callout text-muted">
            <span>{shown.trigger}</span>
            <span>started {timeAgo(shown.startedAt)}</span>
            <LiveDuration startedAt={shown.startedAt} finishedAt={shown.finishedAt} />
          </div>
        </div>
        {#if shown.status === 'running'}
          <Button variant="danger" icon={Square} onclick={cancel}>Cancel run</Button>
        {/if}
      </div>
      {#if shown.error}
        <div class="mb-4"><Alert tone="error">{shown.error}</Alert></div>
      {/if}
      <Card>
        <StepPipeline
          expandable
          bind:expanded
          steps={shown.steps.map((step) => ({ ...step, runStep: step }))}
        >
          {#snippet detail(step)}
            {#if step.status === 'pending'}
              <p class="px-(--card-pad) py-3 text-callout text-muted">Waiting to start</p>
            {:else if step.status === 'skipped'}
              <p class="px-(--card-pad) py-3 text-callout text-muted">Skipped</p>
            {:else}
              <StepLogs text={step.logs} running={step.status === 'running'} />
              {#if step.exitCode !== null}
                <p class="px-(--card-pad) pb-3 text-caption text-muted">
                  exit code {step.exitCode}{step.exitCode ? ' · Error' : ''}
                </p>
              {/if}
            {/if}
          {/snippet}
        </StepPipeline>
      </Card>
    {:else}
      <div class="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div class="max-w-full min-w-0">
          <Button variant="ghost" size="sm" icon={ArrowLeft} href="/screens/jobs">Jobs</Button>
          <div class="flex flex-wrap items-center gap-3">
            <h1
              class="max-w-full truncate text-title-2 font-semibold text-fg"
              {@attach tip(() => job.name)}
            >
              {job.name}
            </h1>
            {#if ready && !deleted}
              <ScheduleBadge scheduleCron={job.scheduleCron} timeZone="UTC" enabled={job.enabled} />
            {/if}
          </div>
          {#if ready && !deleted}
            <p class="mt-1 text-callout wrap-anywhere text-muted">
              {job.project}{job.description ? ` · ${job.description}` : ''}
            </p>
          {/if}
        </div>
        {#if ready && !deleted}
          <div class="flex items-center gap-2.5">
            {#if job.scheduleCron}
              <Button icon={job.enabled ? Pause : Play} onclick={togglePause}>
                {job.enabled ? 'Pause' : 'Resume'}
              </Button>
            {/if}
            {#if active}
              <Button variant="danger" icon={Square} onclick={cancel}>Cancel run</Button>
            {:else}
              <Button variant="primary" icon={Play} onclick={runNow}>Run now</Button>
            {/if}
          </div>
        {/if}
      </div>

      {#if view === 'loading'}
        <div class="grid gap-4">
          <Skeleton width="18rem" height="2.125rem" rounded="0.75rem" />
          <Skeleton height="14rem" rounded="0.875rem" />
          <div class="grid gap-4 @xl:grid-cols-2">
            <Skeleton height="6.75rem" rounded="0.875rem" />
            <Skeleton height="6.75rem" rounded="0.875rem" />
          </div>
        </div>
      {:else if view === 'error'}
        <Alert tone="error" title="Job did not load">
          <div class="grid gap-3">
            <p>Check your connection, then try again. Its schedule is not affected.</p>
            <CommandSnippet
              command="GET /apiv1/jobs/952fb737-0d6a-45a9-893d-e28fe9747f53 503"
              prompt=""
              label="Copy request"
              wrap
            />
          </div>
          {#snippet actions()}<Button size="sm" onclick={retry}>Try again</Button>{/snippet}
        </Alert>
      {:else if deleted}
        <Card>
          <EmptyState title="Job deleted" description="Its schedule and run history are gone.">
            <Button variant="primary" href="/screens/jobs">Back to jobs</Button>
          </EmptyState>
        </Card>
      {:else}
        <div class="mb-5">
          <Tabs variant="toolbar" label="Job" tabs={TABS} bind:value={tab} />
        </div>

        {#if tab === 'overview'}
          <div class="grid gap-4">
            <Card title="Pipeline">
              <StepPipeline
                steps={job.steps.map((step, i) => ({
                  stepOrder: i,
                  name: nameOf(step, i),
                  type: step.type,
                  summary: summaryOf(step)
                }))}
              />
            </Card>
            <div class="grid gap-4 @xl:grid-cols-2">
              <Card title="Latest run">
                {#snippet actions()}
                  {#if latest}
                    <Button size="sm" variant="ghost" onclick={() => openRun(latest)}>
                      View run
                    </Button>
                  {/if}
                {/snippet}
                {#if latest}
                  <div class="flex items-center gap-2 text-caption text-muted tabular-nums">
                    <span>#{latest.number}</span>
                    {@render runBadge(latest.status)}
                    {#if active}
                      <LiveDuration startedAt={latest.startedAt} />
                    {:else}
                      <span>{timeAgo(latest.startedAt)}</span>
                    {/if}
                  </div>
                {:else}
                  <p class="text-callout text-muted">No runs yet</p>
                {/if}
              </Card>
              {#if job.scheduleCron && job.enabled && job.next}
                <Card title="Next run">
                  <p class="flex items-center gap-2 text-callout text-fg">
                    <CalendarClock size={14} />
                    {job.next}
                  </p>
                </Card>
              {/if}
            </div>
          </div>
        {:else if tab === 'runs'}
          {#if runs.length === 0}
            <Card>{@render noRuns()}</Card>
          {:else}
            <Table
              label="Runs"
              {columns}
              rows={runs}
              rowKey={(run) => run.id}
              rowLabel={(run) => `Run #${run.number}`}
              onRowClick={openRun}
            >
              {#snippet cell(run, column)}
                {#if column.id === 'run'}
                  #{run.number}
                {:else if column.id === 'status'}
                  {@render runBadge(run.status)}
                {:else if column.id === 'trigger'}
                  {run.trigger}
                {:else if column.id === 'started'}
                  {timeAgo(run.startedAt)}
                {:else if column.id === 'duration'}
                  <LiveDuration startedAt={run.startedAt} finishedAt={run.finishedAt} />
                {:else}
                  <StepDots steps={run.steps} />
                {/if}
              {/snippet}
            </Table>
          {/if}
        {:else}
          <div class="grid gap-4">
            <JobForm
              bind:name={draft.name}
              bind:description={draft.description}
              bind:scheduleCron={draft.scheduleCron}
              bind:concurrencyPolicy={draft.concurrencyPolicy}
              bind:steps={draft.steps}
              deployments={DEPLOYMENTS}
            />
            {#if settingsError}<Alert tone="error">{settingsError}</Alert>{/if}
            <div><Button variant="primary" onclick={save}>Save changes</Button></div>
            <Card
              title="Move this job"
              description="Move this job to another project in this organization."
            >
              {#snippet actions()}
                <Button icon={FolderInput} onclick={openMove}>Move job</Button>
              {/snippet}
            </Card>
            <Card
              title="Delete this job"
              description="Removes the schedule and every run in its history."
            >
              {#snippet actions()}
                <Button variant="danger" icon={Trash2} onclick={() => (deleting = true)}>
                  Delete job
                </Button>
              {/snippet}
            </Card>
          </div>
        {/if}
      {/if}
    {/if}
  </div>
</Shell>

<Dialog bind:open={moving} title="Move job" size="sm">
  <Field label="Project">
    <Dropdown
      bind:value={target}
      options={PROJECTS.filter((name) => name !== job.project).map((name) => ({
        value: name,
        label: name
      }))}
    />
  </Field>
  {#snippet footer()}
    <Button onclick={() => (moving = false)}>Cancel</Button>
    <Button variant="primary" onclick={move}>Move job</Button>
  {/snippet}
</Dialog>

<ConfirmDialog
  bind:open={deleting}
  danger
  title="Delete job?"
  description={`This permanently deletes "${job.name}" and its run history.`}
  confirmLabel="Delete job"
  onconfirm={remove}
/>
