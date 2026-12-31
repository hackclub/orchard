<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import {
    Alert,
    Button,
    Card,
    ConfirmDialog,
    Dialog,
    Dropdown,
    EmptyState,
    Field,
    Grid,
    GridCell,
    JobForm,
    List,
    ListRow,
    LiveDuration,
    PageHeader,
    PageLayout,
    ProgressTrack,
    RunHistoryStrip,
    ScheduleBadge,
    Section,
    Skeleton,
    StatGroup,
    StatusBadge,
    StepDots,
    StepLogs,
    StepPipeline,
    Tabs,
    draftError,
    emptyStepDraft,
    runStatus,
    timeAgo,
    toasts,
    validateCron,
    type JobRunStatus,
    type JobStepDraft
  } from '@orchardlabs/ui';
  import {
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
  const SPLIT = 720;
  const KINDS = { script: 'Script', app: 'App command', image: 'Custom image' };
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

  const latest = $derived(runs[0]);
  const active = $derived(runs.find((run) => run.status === 'running'));
  const shown = $derived(runs.find((run) => run.id === openId));
  const ready = $derived(view === 'filled' || view === 'empty');
  const split = $derived(width >= SPLIT);
  const chosen = $derived(shown ?? (split ? latest : undefined));
  const scheduled = $derived(!!job.scheduleCron && job.enabled && !!job.next);

  const spanOf = (from: string | null, to: string | null) =>
    from ? (to ? new Date(to).getTime() : Date.now()) - new Date(from).getTime() : 0;
  const shareOf = (from: string | null, to: string | null, longest: number) =>
    Math.max(0.02, spanOf(from, to) / longest);
  const lengthOf = (from: string | null, to: string | null) => {
    const seconds = Math.max(0, Math.round(spanOf(from, to) / 1000));
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  };
  const failedIn = (status: JobRunStatus) => status === 'failed' || status === 'timed_out';
  const longestRun = $derived(
    Math.max(1, ...runs.map((run) => spanOf(run.startedAt, run.finishedAt)))
  );
  const longestStep = $derived(
    Math.max(1, ...(latest?.steps ?? []).map((step) => spanOf(step.startedAt, step.finishedAt)))
  );

  onMount(() => {
    const params = new URLSearchParams(location.search);
    const wanted = TABS.find((item) => item.id === params.get('tab'));
    if (wanted) tab = wanted.id;
    const run = runs.find((item) => String(item.number) === params.get('run'));
    if (run && ready) openRun(run);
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
  <StatusBadge variant="plain" meta={runStatus(status)} />
{/snippet}

{#snippet noRuns()}
  <EmptyState title="No runs yet" description="Each run shows up here with its steps and logs.">
    {#snippet icon()}<History />{/snippet}
    <Button variant="primary" onclick={runNow}>Run now</Button>
  </EmptyState>
{/snippet}

{#snippet schedule()}
  <ScheduleBadge scheduleCron={job.scheduleCron} timeZone="UTC" enabled={job.enabled} />
{/snippet}

{#snippet facts()}
  {#if view === 'loading'}
    <Skeleton>{@render schedule()}</Skeleton>
  {:else if ready && !deleted}
    <span class="flex shrink-0 items-center gap-3">
      {@render schedule()}
      {#if scheduled}<span class="text-callout text-muted">next {job.next}</span>{/if}
    </span>
  {/if}
{/snippet}

{#snippet bar(share: number, status: JobRunStatus)}
  <span class="w-12 shrink-0 @md:w-16" aria-hidden="true">
    <ProgressTrack
      value={share}
      tone={failedIn(status) ? 'error' : 'neutral'}
      working={status === 'running'}
    />
  </span>
{/snippet}

{#snippet runDetail(run: Run)}
  {#if run.error}<Alert tone="error">{run.error}</Alert>{/if}
  <StepPipeline
    expandable
    bind:expanded
    steps={run.steps.map((step) => ({ ...step, runStep: step }))}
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
{/snippet}

{#snippet runList()}
  <div class="@container">
    <List label="Runs">
      {#each runs as run (run.id)}
        <ListRow
          title="Run #{run.number}"
          subtitle="{run.trigger} · {timeAgo(run.startedAt)}"
          selected={split && chosen?.id === run.id}
          onclick={() => openRun(run)}
        >
          {#snippet titleSuffix()}{@render runBadge(run.status)}{/snippet}
          {#snippet trailing()}
            <span class="hidden @md:flex"><StepDots steps={run.steps} /></span>
            {@render bar(shareOf(run.startedAt, run.finishedAt, longestRun), run.status)}
            <span class="min-w-12 text-right">
              <LiveDuration startedAt={run.startedAt} finishedAt={run.finishedAt} />
            </span>
          {/snippet}
        </ListRow>
      {/each}
    </List>
  </div>
{/snippet}

{#snippet section()}
  {#if tab === 'overview'}
    <Grid>
      <GridCell span={8} fill>
        <Card title="Latest run" flush>
          {#snippet actions()}
            {#if latest}
              {@render runBadge(latest.status)}
              <Button size="sm" variant="ghost" onclick={() => openRun(latest)}>View run</Button>
            {/if}
          {/snippet}
          {#if latest}
            <div class="@container grid gap-3">
              <div class="flex items-end gap-4 px-(--card-pad)">
                <StatGroup
                  class="flex-1"
                  size="hero"
                  label="Duration"
                  value={active === latest
                    ? 'Running'
                    : lengthOf(latest.startedAt, latest.finishedAt)}
                  detail="#{latest.number} · {latest.trigger} · {timeAgo(latest.startedAt)}"
                  tone={failedIn(latest.status) ? 'error' : 'neutral'}
                />
                <span class="hidden shrink-0 pb-1 @lg:flex">
                  <RunHistoryStrip {runs} />
                </span>
              </div>
              {#if latest.error}
                <div class="px-(--card-pad)"><Alert tone="error">{latest.error}</Alert></div>
              {/if}
              <List inset={false} label="Steps of run #{latest.number}">
                {#each latest.steps as step, i (step.stepOrder)}
                  <ListRow title={step.name}>
                    {#snippet leading()}
                      <span class="w-4 text-center text-callout text-muted tabular-nums">
                        {i + 1}
                      </span>
                    {/snippet}
                    {#snippet titleSuffix()}
                      {#if step.status !== 'succeeded'}{@render runBadge(step.status)}{/if}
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
            </div>
          {:else}
            <EmptyState size="sm" title="No runs yet">
              {#snippet icon()}<History />{/snippet}
            </EmptyState>
          {/if}
        </Card>
      </GridCell>
      <GridCell span={4} sm={6} fill>
        <Card title="Pipeline" flush>
          <List inset={false} label="Pipeline">
            {#each job.steps as step, i (i)}
              <ListRow
                title={nameOf(step, i)}
                subtitle={summaryOf(step)}
                trailing={KINDS[step.type]}
              >
                {#snippet leading()}
                  <span class="w-4 text-center text-callout text-muted tabular-nums">{i + 1}</span>
                {/snippet}
              </ListRow>
            {/each}
          </List>
        </Card>
      </GridCell>
    </Grid>
  {:else if tab === 'runs'}
    {#if runs.length === 0}
      {@render noRuns()}
    {:else if split && chosen}
      <Grid align="start">
        <GridCell span={5}>{@render runList()}</GridCell>
        <GridCell span={7}>
          <Section
            title="Run #{chosen.number}"
            detail="{chosen.trigger} · started {timeAgo(chosen.startedAt)}"
          >
            {#snippet actions()}
              {@render runBadge(chosen.status)}
              <span class="text-callout text-muted tabular-nums">
                <LiveDuration startedAt={chosen.startedAt} finishedAt={chosen.finishedAt} />
              </span>
            {/snippet}
            {@render runDetail(chosen)}
          </Section>
        </GridCell>
      </Grid>
    {:else}
      {@render runList()}
    {/if}
  {:else}
    <Grid>
      <GridCell span={8}>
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
      </GridCell>
    </Grid>
  {/if}
{/snippet}

<Shell active="jobs">
  <PageLayout>
    {#snippet header()}
      {#if shown && !split}
        <PageHeader
          title="Run #{shown.number}"
          back={{ label: job.name, onclick: () => (openId = null) }}
          collapse={false}
        >
          {#snippet badge()}{@render runBadge(shown.status)}{/snippet}
          {#snippet meta()}
            <div class="flex flex-wrap items-baseline gap-x-3 text-callout text-muted">
              <span>{shown.trigger}</span>
              <span>started {timeAgo(shown.startedAt)}</span>
              <LiveDuration startedAt={shown.startedAt} finishedAt={shown.finishedAt} />
            </div>
          {/snippet}
          {#snippet actions()}
            {#if shown.status === 'running'}
              <Button variant="danger" icon={Square} onclick={cancel}>Cancel run</Button>
            {/if}
          {/snippet}
        </PageHeader>
      {:else}
        <PageHeader
          title={job.name}
          back={{ label: 'Jobs', href: '/screens/jobs' }}
          description={view !== 'error' && !deleted
            ? `${job.project}${job.description ? ` · ${job.description}` : ''}`
            : undefined}
          collapse="wrap"
        >
          {#snippet badge()}
            <span class="hidden @[40rem]:contents">{@render facts()}</span>
          {/snippet}
          {#snippet meta()}
            <span class="contents @[40rem]:hidden">{@render facts()}</span>
          {/snippet}
          {#snippet actions()}
            {#if view !== 'error' && !deleted}
              {#if job.scheduleCron}
                <Button icon={job.enabled ? Pause : Play} disabled={!ready} onclick={togglePause}>
                  {job.enabled ? 'Pause' : 'Resume'}
                </Button>
              {/if}
              {#if active}
                <Button variant="danger" icon={Square} onclick={cancel}>Cancel run</Button>
              {:else}
                <Button variant="primary" icon={Play} disabled={!ready} onclick={runNow}
                  >Run now</Button
                >
              {/if}
            {/if}
          {/snippet}
          {#if view !== 'error' && !deleted}
            <div class="flex min-w-0">
              <Tabs variant="toolbar" label="Job" tabs={TABS} bind:value={tab} />
            </div>
          {/if}
        </PageHeader>
      {/if}
    {/snippet}

    <div class="grid gap-(--gap-card)" bind:clientWidth={width}>
      {#if shown && !split}
        {@render runDetail(shown)}
      {:else if view === 'error'}
        <EmptyState
          kind="error"
          title="Couldn't load this job"
          description="Check your connection, then try again. Its schedule is not affected."
          onretry={retry}
        />
      {:else if deleted}
        <EmptyState title="Job deleted" description="Its schedule and run history are gone.">
          {#snippet icon()}<Trash2 />{/snippet}
          <Button variant="primary" href="/screens/jobs">Back to jobs</Button>
        </EmptyState>
      {:else if view === 'loading'}
        <div role="status" aria-label="Loading {job.name}">
          <Skeleton>{@render section()}</Skeleton>
        </div>
      {:else}
        {@render section()}
      {/if}
    </div>
  </PageLayout>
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
