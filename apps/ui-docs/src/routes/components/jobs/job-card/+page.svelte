<script lang="ts">
  import { JobCard } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LONG, at, job, marks } from '../demo';

  const noop = () => {};
  const runHref = (run: { number: number }) => `/screens/job?tab=runs&run=${run.number}`;
  const RUN_MS = 3000;
  let live = $state(job());

  function run() {
    if (live.lastRun?.status === 'running') return;
    const past = live.recentRuns ?? [];
    const number = (past[0]?.number ?? 0) + 1;
    const startedAt = new Date().toISOString();
    const show = (status: 'running' | 'succeeded') =>
      (live = {
        ...live,
        lastRun: {
          status,
          startedAt,
          finishedAt: status === 'running' ? null : new Date().toISOString()
        },
        recentRuns: [{ id: `run-${number}`, number, status }, ...past]
      });
    show('running');
    setTimeout(() => show('succeeded'), RUN_MS);
  }

  const props = [
    {
      name: 'job',
      type: 'JobSummary',
      description:
        'Name, project, schedule, whether it is enabled, the last run and recent runs, newest first.'
    },
    { name: 'href', type: 'string', description: 'Where the card opens.' },
    { name: 'next', type: 'string', description: 'When it runs next, such as "in 3d".' },
    { name: 'editHref', type: 'string', description: 'Adds Edit to the menu.' },
    { name: 'runHref', type: '(run) => string', description: 'Links each bar to its run.' },
    {
      name: 'starting',
      type: 'boolean',
      default: 'false',
      description: 'Shows the Run button at work.'
    },
    { name: 'onrun', type: '() => void', description: 'Run was pressed.' },
    { name: 'ontogglepause', type: '() => void', description: 'Pause or Resume was picked.' },
    { name: 'ondelete', type: '() => void', description: 'Delete was picked. Offer undo.' }
  ];
</script>

<ComponentDoc
  title="Job card"
  truncates
  {props}
  guide={[
    'Give each job in a list one card.',
    'Leave out the project when the list mixes several.'
  ]}
>
  <StateGrid columns={1}>
    <State label="Play" align="fill">
      <JobCard
        job={live}
        href="/screens/job"
        editHref="/screens/job?tab=settings"
        next="in 3d"
        onrun={run}
        ontogglepause={() => (live = { ...live, enabled: !live.enabled })}
        ondelete={noop}
      />
    </State>
    <State label="Paused, last run failed" align="fill"
      ><JobCard
        job={job({
          enabled: false,
          lastRun: { status: 'failed', startedAt: at(90), finishedAt: at(89) },
          recentRuns: marks(['failed', 'succeeded', 'succeeded'])
        })}
        href="/screens/job"
        {runHref}
        onrun={noop}
        ontogglepause={noop}
        ondelete={noop}
      /></State
    >
    <State label="Never run, manual only" align="fill"
      ><JobCard
        job={job({ scheduleCron: null, lastRun: null, recentRuns: [] })}
        href="/screens/job"
        onrun={noop}
        ontogglepause={noop}
        ondelete={noop}
      /></State
    >
    <State label="Starting" align="fill"
      ><JobCard
        job={job()}
        href="/screens/job"
        starting
        onrun={noop}
        ontogglepause={noop}
        ondelete={noop}
      /></State
    >
    <State label="Long text" align="fill"
      ><JobCard
        job={job({
          name: LONG,
          projectName: 'storefront-and-payments',
          description:
            'Match every order against the provider ledger, then file a ticket for each one that differs',
          recentRuns: marks(Array(10).fill('succeeded'))
        })}
        href="/screens/job"
        next="in 12h"
        {runHref}
        onrun={noop}
        ontogglepause={noop}
        ondelete={noop}
      /></State
    >
    <State label="Running" align="fill"
      ><JobCard
        job={job({
          lastRun: { status: 'running', startedAt: at(0.4), finishedAt: null },
          recentRuns: marks(['running', 'succeeded', 'succeeded', 'failed'])
        })}
        href="/screens/job"
        {runHref}
        onrun={noop}
        ontogglepause={noop}
        ondelete={noop}
      /></State
    >
    <State label="Queued" align="fill"
      ><JobCard
        job={job({
          lastRun: { status: 'pending', startedAt: null, finishedAt: null },
          recentRuns: marks(['pending', 'succeeded'])
        })}
        href="/screens/job"
        {runHref}
        onrun={noop}
        ontogglepause={noop}
        ondelete={noop}
      /></State
    >
    <State label="Timed out" align="fill"
      ><JobCard
        job={job({
          lastRun: { status: 'timed_out', startedAt: at(70), finishedAt: at(10) },
          recentRuns: marks(['timed_out', 'succeeded', 'succeeded'])
        })}
        href="/screens/job"
        {runHref}
        onrun={noop}
        ontogglepause={noop}
        ondelete={noop}
      /></State
    >
    <State label="Canceled" align="fill"
      ><JobCard
        job={job({
          lastRun: { status: 'canceled', startedAt: at(12), finishedAt: at(11) },
          recentRuns: marks(['canceled', 'skipped', 'succeeded'])
        })}
        href="/screens/job"
        {runHref}
        onrun={noop}
        ontogglepause={noop}
        ondelete={noop}
      /></State
    >
    <State label="Ten runs" align="fill"
      ><JobCard
        job={job({
          recentRuns: marks([
            'succeeded',
            'succeeded',
            'failed',
            'succeeded',
            'timed_out',
            'succeeded',
            'canceled',
            'succeeded',
            'succeeded',
            'succeeded'
          ])
        })}
        href="/screens/job"
        {runHref}
        onrun={noop}
        ontogglepause={noop}
        ondelete={noop}
      /></State
    >
    <State label="Name only" align="fill"
      ><JobCard
        job={job({ projectName: undefined, description: undefined })}
        href="/screens/job"
        {runHref}
        onrun={noop}
        ontogglepause={noop}
        ondelete={noop}
      /></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full">
      <JobCard job={job()} href="/screens/job" onrun={noop} ontogglepause={noop} ondelete={noop} />
    </div>{/snippet}
  {#snippet bad()}<div class="w-full">
      <JobCard
        job={job({ projectName: undefined, description: undefined })}
        href="/screens/job"
        onrun={noop}
        ontogglepause={noop}
        ondelete={noop}
      />
    </div>{/snippet}
</ComponentDoc>
