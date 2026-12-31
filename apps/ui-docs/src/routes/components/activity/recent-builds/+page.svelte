<script lang="ts">
  import { Button, RecentBuilds, type RecentBuild } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LONG, builds, steps } from '../demo';

  const all = builds();
  const [running, done, broken] = all;
  let live = $state<RecentBuild[]>([done, broken]);
  let count = 0;

  function start() {
    count += 1;
    const id = `live-${count}`;
    const begun = Date.now();
    live = [
      {
        ...running,
        id,
        at: begun,
        phases: steps(3).map((phase, i) => ({
          ...phase,
          ms: i < 2 ? phase.ms : 0,
          live: i === 2,
          since: i === 2 ? begun : undefined
        }))
      },
      ...live
    ].slice(0, 4);
    setTimeout(() => {
      live = live.map((build) =>
        build.id === id
          ? { ...done, id, title: running.title, context: running.context, at: begun }
          : build
      );
    }, 5000);
  }

  const props = [
    {
      name: 'builds',
      type: 'RecentBuild[]',
      description:
        'Newest first. Each takes id, title, message, status, at, href, and optional phases, duration, eta.'
    },
    {
      name: 'title',
      type: 'string',
      default: "'Recent builds'",
      description: 'Heading of the widget.'
    },
    { name: 'meta', type: 'string', description: 'Fact at the end of the header.' },
    { name: 'limit', type: 'number', default: '4', description: 'How many builds to show.' },
    {
      name: 'mark',
      type: 'Snippet<[build, size]>',
      description: 'Draws the icon of each build.'
    }
  ];
</script>

<ComponentDoc
  title="Recent builds"
  truncates
  {props}
  guide={['Show the last few and link to the rest.', 'Show a build for every commit.']}
>
  <StateGrid columns={2}>
    <State label="Running, live and failed" align="fill"
      ><RecentBuilds builds={all} meta="Today" /></State
    >
    <State label="Running" align="fill"><RecentBuilds builds={[running]} /></State>
    <State label="Live" align="fill"><RecentBuilds builds={[done]} /></State>
    <State label="Failed" align="fill"><RecentBuilds builds={[broken]} /></State>
    <State label="Without phases" align="fill">
      <RecentBuilds builds={[{ ...done, phases: undefined }]} />
    </State>
    <State label="Long text" align="fill">
      <RecentBuilds
        builds={[
          {
            ...done,
            title: LONG,
            context: 'Storefront and payments, production',
            branch: 'feature/move-every-checkout-request-behind-the-edge-cache',
            message: 'Move every checkout request behind the new edge cache and keep sessions warm'
          },
          broken
        ]}
      />
    </State>
    <State label="In a 256 px card" align="fill">
      <div class="w-64 max-w-full" data-testid="small-card">
        <RecentBuilds
          limit={5}
          builds={[
            done,
            ...['worker', 'shipwright', 'game-server', LONG].map((title, index) => ({
              ...done,
              id: `small-${index}`,
              title
            }))
          ]}
        />
      </div>
    </State>
    <State label="Play" align="fill">
      <div class="grid content-start gap-3">
        <div><Button size="sm" onclick={start}>Start a build</Button></div>
        <RecentBuilds builds={live} />
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full"><RecentBuilds builds={[done]} meta="Today" /></div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <RecentBuilds
        title="All builds"
        builds={[1, 2, 3, 4].map((n) => ({ ...done, id: `${n}` }))}
      />
    </div>
  {/snippet}
</ComponentDoc>
