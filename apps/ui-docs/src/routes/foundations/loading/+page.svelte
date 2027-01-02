<script lang="ts">
  import {
    ActivityGroup,
    ActivityRow,
    Avatar,
    Button,
    CapacityList,
    Card,
    EmptyState,
    HeatmapChart,
    IconButton,
    ItemLabel,
    JobCard,
    List,
    ListRow,
    LiveIsland,
    LogViewer,
    Metric,
    MetricPanel,
    SegmentedControl,
    SettingRow,
    SettingsList,
    SetupChecklist,
    Stat,
    StatusBadge,
    StatusDot,
    Switch,
    Table,
    TimeChart,
    TopList,
    statusMeta,
    type LogLine
  } from '@orchardlabs/ui';
  import {
    AppWindow,
    CalendarClock,
    Check,
    Ellipsis,
    Gauge,
    Globe,
    HardDrive,
    History,
    ListChecks,
    Rocket,
    Route,
    Settings2,
    Users
  } from 'lucide-svelte';
  import Block from '$lib/Block.svelte';
  import Page from '$lib/Page.svelte';
  import { building } from '../../components/activity/demo';
  import { job } from '../../components/jobs/demo';
  import {
    bytes,
    count,
    HOUR_AGO,
    latencyCells,
    ms,
    NOW,
    wave
  } from '../../components/metrics/samples';
  import Stage, { VIEWS, type View } from './Stage.svelte';

  type Person = { name: string; email: string; role: string };
  type Domain = { host: string; kind: string; requests: number };

  let all = $state<View>('loading');
  let turn = $state(0);
  let passwords = $state(true);

  const pick = (next: string) => {
    all = next as View;
    turn += 1;
  };
  const status = (view: View) => (view === 'loaded' || view === 'empty' ? 'ready' : view);
  const noop = () => {};

  const PEOPLE: Person[] = [
    { name: 'Marlowe Reyes', email: 'marlowe@example.com', role: 'Owner' },
    { name: 'Wren Okafor', email: 'wren@example.com', role: 'Admin' },
    { name: 'Ada Lovelace', email: 'ada@example.com', role: 'Member' }
  ];
  const SOMEONE: Person[] = ['Someone here', 'Another person', 'One more'].map((name) => ({
    name,
    email: 'someone@example.com',
    role: 'Member'
  }));
  const DOMAINS: Domain[] = [
    { host: 'shop.example.com', kind: 'Custom', requests: 18_204 },
    { host: 'storefront.orchard.my', kind: 'Included', requests: 2_911 },
    { host: 'checkout.example.com', kind: 'Custom', requests: 764 }
  ];
  const SOME_DOMAINS: Domain[] = ['some.example.com', 'another.example.com', 'one.example.com'].map(
    (host) => ({ host, kind: 'Included', requests: 10_000 })
  );
  const APPS = [
    { name: 'storefront', from: 'main', cpu: '184m' },
    { name: 'checkout', from: 'release', cpu: '92m' },
    { name: 'mailer', from: 'main', cpu: '11m' }
  ];
  const SOME_APPS = ['some app', 'another', 'third one'].map((name) => ({
    name,
    from: 'main',
    cpu: '100m'
  }));
  const VOLUMES = [
    { id: 'orders', label: 'orders', value: 41e3, max: 50e3 },
    { id: 'media', label: 'media', value: 12e3, max: 100e3 },
    { id: 'cache', label: 'cache', value: 3e3, max: 10e3 }
  ];
  const PATHS = [
    { id: 'a', label: '/checkout', value: 8_120 },
    { id: 'b', label: '/products', value: 5_440 },
    { id: 'c', label: '/cart', value: 1_902 }
  ];
  const EVENTS = [
    { title: 'Add gift cards', meta: 'main, a1b2c3d', time: '4m ago' },
    { title: 'Raise memory to 1 GB', meta: 'main, 77f02ae', time: '2h ago' },
    { title: 'Fix rounding in totals', meta: 'main, 0c4419b', time: '1d ago' }
  ];
  const SETUP = [
    { id: 'source', title: 'Connect GitHub', detail: 'Deploy from a repository', done: true },
    { id: 'domain', title: 'Add a domain', detail: 'Serve apps on your own name', done: false },
    { id: 'team', title: 'Invite the team', detail: 'Share this organization', done: false }
  ];
  const LINES: LogLine[] = [
    'Listening on port 3000',
    'GET /products 200 in 18 ms',
    'GET /cart 200 in 9 ms',
    'POST /checkout 201 in 142 ms',
    'Sent receipt for order 1284'
  ].map((text, i) => ({ id: i, text, time: NOW - (5 - i) * 1000 }));

  const memory = wave(60, 320, 60);
  const requests = wave(60, 180, 40);
  const live = statusMeta('success', 'Live');
</script>

<svelte:head><title>Loading and empty - Orchard Design System</title></svelte:head>

{#snippet lead()}<SegmentedControl
    label="All components"
    options={VIEWS}
    value={all}
    onchange={pick}
  />{/snippet}

<Page title="Loading and empty" actions={lead}>
  <Block title="Lists">
    <div class="demos">
      <Stage title="Members" height="13rem" {all} {turn} nothing="No members yet">
        {#snippet icon()}<Users />{/snippet}
        {#snippet create()}<Button variant="primary">Invite people</Button>{/snippet}
        {#snippet content(view)}
          <List label="Members">
            {#each view === 'loading' ? SOMEONE : PEOPLE as person (person.name)}
              <ListRow title={person.name} subtitle={person.email} trailing={person.role}>
                {#snippet leading()}<Avatar
                    user={{ name: person.name }}
                    size={32}
                    alt=""
                  />{/snippet}
              </ListRow>
            {/each}
          </List>
        {/snippet}
      </Stage>
      <Stage
        title="Domains"
        height="17rem"
        own={['loading', 'empty']}
        {all}
        {turn}
        nothing="No domains yet"
      >
        {#snippet content(view)}
          <Card padding="none">
            <Table
              inset={false}
              label="Domains"
              columns={[
                { id: 'host', label: 'Domain' },
                { id: 'requests', label: 'Requests', numeric: true }
              ]}
              rows={view === 'loaded' ? DOMAINS : []}
              rowKey={(row: Domain) => row.host}
              loading={view === 'loading'}
              sample={SOME_DOMAINS}
            >
              {#snippet cell(row: Domain, column)}
                {#if column.id === 'host'}
                  <ItemLabel title={row.host} detail={row.kind} />
                {:else}
                  {count(row.requests)}
                {/if}
              {/snippet}
              {#snippet actions()}
                <IconButton size="sm" icon={Ellipsis} label="Domain options" />
              {/snippet}
              {#snippet empty()}
                <EmptyState size="sm" title="No domains yet">
                  {#snippet icon()}<Globe />{/snippet}
                  <Button size="sm">Add domain</Button>
                </EmptyState>
              {/snippet}
            </Table>
          </Card>
        {/snippet}
      </Stage>
      <Stage title="Deploys" height="13rem" {all} {turn} nothing="No deploys yet">
        {#snippet icon()}<History />{/snippet}
        {#snippet create()}<Button variant="primary">Deploy</Button>{/snippet}
        {#snippet content()}
          <ActivityGroup>
            {#each EVENTS as event (event.title)}
              <ActivityRow title={event.title} meta={event.meta} time={event.time}>
                {#snippet tile()}<StatusDot
                    meta={{ kind: 'success', label: 'Live', icon: Check }}
                  />{/snippet}
              </ActivityRow>
            {/each}
          </ActivityGroup>
        {/snippet}
      </Stage>
      <Stage title="Settings" height="12rem" {all} {turn} nothing="Nothing to set up here">
        {#snippet icon()}<Settings2 />{/snippet}
        {#snippet content()}
          <Card>
            <SettingsList label="Sign-in">
              <SettingRow label="Passwords"
                ><Switch bind:checked={passwords} label="Passwords" /></SettingRow
              >
              <SettingRow label="Session length">30 days</SettingRow>
            </SettingsList>
          </Card>
        {/snippet}
      </Stage>
      <Stage
        title="Setup"
        height="20rem"
        own={['loading']}
        {all}
        {turn}
        nothing="Everything is set up"
      >
        {#snippet icon()}<ListChecks />{/snippet}
        {#snippet content(view)}
          <SetupChecklist items={SETUP} loading={view === 'loading'} />
        {/snippet}
      </Stage>
    </div>
  </Block>

  <Block title="Cards">
    <div class="demos">
      <Stage title="Apps" height="24rem" {all} {turn} nothing="No apps yet">
        {#snippet icon()}<AppWindow />{/snippet}
        {#snippet create()}<Button variant="primary">Create app</Button>{/snippet}
        {#snippet content(view)}
          <div class="cards">
            {#each view === 'loading' ? SOME_APPS : APPS as app (app.name)}
              <Card title={app.name}>
                {#snippet actions()}<StatusBadge meta={live} />{/snippet}
                <Metric label="CPU" value={app.cpu} />
              </Card>
            {/each}
          </div>
        {/snippet}
      </Stage>
      <Stage title="Jobs" height="13rem" {all} {turn} nothing="No jobs yet">
        {#snippet icon()}<CalendarClock />{/snippet}
        {#snippet create()}<Button variant="primary">Create job</Button>{/snippet}
        {#snippet content()}
          <JobCard
            job={job()}
            href="/screens/job"
            next="in 3d"
            onrun={noop}
            ontogglepause={noop}
            ondelete={noop}
          />
        {/snippet}
      </Stage>
    </div>
  </Block>

  <Block title="Metrics and charts">
    <div class="demos">
      <Stage
        title="Memory"
        height="25rem"
        own={['loading', 'empty', 'error']}
        {all}
        {turn}
        nothing="No data in this range"
      >
        {#snippet content(view, retry)}
          <MetricPanel
            title="Memory"
            series={view === 'loaded' ? [{ id: 'web', label: 'web', points: memory }] : []}
            from={HOUR_AGO}
            to={NOW}
            format={bytes}
            aggregate="avg"
            table={false}
            height={220}
            status={status(view)}
            onretry={retry}
          />
        {/snippet}
      </Stage>
      <Stage
        title="Requests"
        height="13rem"
        own={['loading', 'empty', 'error']}
        {all}
        {turn}
        nothing="No requests in this range"
      >
        {#snippet content(view, retry)}
          <TimeChart
            label="Requests"
            display="bars"
            series={view === 'loaded' ? [{ id: 'web', label: 'web', points: requests }] : []}
            from={HOUR_AGO}
            to={NOW}
            format={count}
            height={200}
            legend={false}
            status={status(view)}
            empty="No requests in this range"
            onretry={retry}
          />
        {/snippet}
      </Stage>
      <Stage
        title="Latency"
        height="17rem"
        own={['loading', 'empty', 'error']}
        {all}
        {turn}
        nothing="No requests in this range"
      >
        {#snippet content(view, retry)}
          <HeatmapChart
            cells={view === 'loaded' ? latencyCells() : []}
            label="Latency"
            format={ms}
            height={200}
            status={status(view)}
            empty="No requests in this range"
            onretry={retry}
          />
        {/snippet}
      </Stage>
      <Stage title="Traffic" height="9rem" own={['loading']} {all} {turn} nothing="No traffic yet">
        {#snippet icon()}<Gauge />{/snippet}
        {#snippet content(view)}
          <Stat label="Requests a minute" points={requests} format={count} status={status(view)} />
        {/snippet}
      </Stage>
      <Stage title="Volumes" height="12rem" {all} {turn} nothing="No volumes yet">
        {#snippet icon()}<HardDrive />{/snippet}
        {#snippet create()}<Button variant="primary">Add volume</Button>{/snippet}
        {#snippet content()}<CapacityList
            items={VOLUMES}
            format={bytes}
            label="Volumes"
          />{/snippet}
      </Stage>
      <Stage title="Paths" height="10rem" {all} {turn} nothing="No requests in this range">
        {#snippet icon()}<Route />{/snippet}
        {#snippet content()}<TopList items={PATHS} format={count} label="Paths" />{/snippet}
      </Stage>
    </div>
  </Block>

  <Block title="Logs and activity">
    <div class="demos">
      <Stage
        title="Logs"
        height="20rem"
        own={['loading', 'empty', 'error']}
        {all}
        {turn}
        nothing="No output yet"
      >
        {#snippet content(view, retry)}
          <LogViewer
            lines={view === 'loaded' ? LINES : []}
            label="Storefront logs"
            height="20rem"
            toolbar
            loading={view === 'loading'}
            error={view === 'error' ? "The server didn't answer." : null}
            onretry={retry}
          />
        {/snippet}
      </Stage>
      <Stage
        title="Island"
        height="8rem"
        own={['loading']}
        {all}
        {turn}
        nothing="Nothing is running"
      >
        {#snippet icon()}<Rocket />{/snippet}
        {#snippet content(view)}
          <LiveIsland
            inline
            announce={false}
            loading={view === 'loading'}
            activities={view === 'loaded' ? [building] : []}
          />
        {/snippet}
      </Stage>
    </div>
  </Block>
</Page>

<style>
  .demos {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-section);
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
    gap: var(--gap-card);
  }
</style>
