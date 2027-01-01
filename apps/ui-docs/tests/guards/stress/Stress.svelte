<script lang="ts">
  import {
    Alert,
    AlertStack,
    Badge,
    Breadcrumbs,
    Button,
    CapacityList,
    EmptyState,
    Input,
    ItemCard,
    ItemRow,
    JobCard,
    List,
    ListRow,
    LiveIsland,
    Metric,
    MetricPanel,
    MiddleTruncate,
    NeedsAttention,
    PageHeader,
    RecentBuilds,
    SegmentedControl,
    Select,
    Stat,
    StatusBadge,
    Table,
    Tabs,
    TopList,
    resourceStatus,
    type TableColumn
  } from '@orchardlabs/ui';
  import { Box, Pause, RotateCw, Trash2 } from 'lucide-svelte';
  import type { PARTS } from './parts';
  import {
    EMAIL,
    FROM,
    HOST,
    HUGE,
    NAME,
    NOW,
    PATH,
    PERSON,
    SENTENCE,
    SHORT,
    activities,
    activity,
    alerts,
    attention,
    builds,
    bytes,
    capacity,
    count,
    job,
    paths,
    series
  } from './data';

  let { part }: { part: (typeof PARTS)[number] } = $props();

  type Person = { name: string; email: string; requests: number | null };
  const people: Person[] = [
    { name: PERSON, email: EMAIL, requests: HUGE },
    { name: SHORT, email: '', requests: null }
  ];
  const columns: TableColumn<Person>[] = [
    { id: 'name', label: 'Name', width: 'minmax(7rem, 1fr)', sortable: true },
    { id: 'email', label: 'Email', width: 'minmax(7rem, 1fr)' },
    { id: 'requests', label: 'Requests', numeric: true, sortable: true }
  ];
  const tabs = [
    { id: 'long', label: 'Environment variables and secrets', count: HUGE },
    { id: 'runs', label: 'Runs', count: 0 },
    { id: 'settings', label: 'Settings' }
  ];
  const options = [
    { value: 'long', label: `${NAME} in Frankfurt` },
    { value: 'short', label: SHORT }
  ];
  const actions = [
    { label: 'Redeploy', icon: RotateCw },
    { label: 'Pause', icon: Pause },
    { label: 'Delete', icon: Trash2 }
  ];
  const noop = () => {};
  let tab = $state('long');
  let segment = $state('long');
</script>

<div class="flex min-h-dvh flex-col gap-6 p-6">
  {#if part === 'island'}
    {#each activities as one (one.id)}
      <LiveIsland inline activities={[one]} announce={false} />
      <LiveIsland inline open activities={[one]} announce={false} />
    {/each}
    <LiveIsland inline open {activities} announce={false} />
  {:else if part === 'builds'}
    <RecentBuilds {builds} title={NAME} meta={SENTENCE} />
    <div class="max-w-64"><RecentBuilds {builds} meta="Today" /></div>
  {:else if part === 'alerts'}
    <AlertStack {alerts} open />
    <Alert tone="error" title={`${HOST} does not point here`}>{SENTENCE}</Alert>
    <NeedsAttention items={attention.map((item) => ({ ...item, icon: Box }))} />
  {:else if part === 'lists'}
    <List label="Resources">
      <ItemRow
        name={NAME}
        icon={Box}
        status={resourceStatus('running')}
        address={HOST}
        detail="feature/aleksandra/keep-signed-in-sessions-warm"
        meta="4 months ago"
        href="#long"
        {actions}
      />
      <ItemRow name={SHORT} icon={Box} status={resourceStatus('failed')} href="#short" />
      <ListRow title={PERSON} subtitle={EMAIL} />
      <ListRow title={SHORT} />
    </List>
  {:else if part === 'cards'}
    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <ItemCard
        name={NAME}
        icon={Box}
        status={resourceStatus('running')}
        detail={HOST}
        value={`${count(HUGE)} replicas`}
        meta="4 months ago"
        href="#long"
        {actions}
      />
      <ItemCard name={SHORT} icon={Box} status={resourceStatus('stopped')} />
    </div>
    <JobCard {job} href="#job" onrun={noop} ontogglepause={noop} ondelete={noop} />
    <div class="grid grid-cols-2 gap-4">
      <Metric label={`Requests to ${PATH}`} value={count(HUGE)} unit="ms" detail={SENTENCE} />
      <Metric label="Visitors" value={0} />
    </div>
  {:else if part === 'charts'}
    <TopList items={paths} format={count} label="Busiest paths" />
    <CapacityList items={capacity} format={bytes} label="Memory by service" />
    <div class="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
      <MetricPanel title={`Requests to ${PATH}`} {series} from={FROM} to={NOW} format={count} />
      <MetricPanel
        title="Error rate"
        {series}
        from={FROM}
        to={NOW}
        format={count}
        height={96}
        table={false}
      />
    </div>
    <div class="w-64">
      <Stat
        label={`Requests to ${PATH}`}
        points={series[0].points}
        format={count}
        unit="requests"
      />
    </div>
  {:else if part === 'headers'}
    <Breadcrumbs
      crumbs={[
        { label: 'Northwind Industries Holdings', href: '#org' },
        { label: NAME, href: '#app' },
        { label: PATH }
      ]}
    />
    <PageHeader title={NAME} description={SENTENCE} status={resourceStatus('running')}>
      {#snippet actions()}
        <Button>Open the production site</Button>
        <Button variant="primary">Deploy again</Button>
      {/snippet}
    </PageHeader>
    <PageHeader title={SHORT} />
    <MiddleTruncate text={HOST} />
  {:else if part === 'tables'}
    <Table {columns} rows={people} rowKey={(person) => person.name} label="People">
      {#snippet cell(person, column)}
        {#if column.id === 'requests'}
          {person.requests === null ? '–' : count(person.requests)}
        {:else}
          {column.id === 'name' ? person.name : person.email}
        {/if}
      {/snippet}
    </Table>
  {:else if part === 'controls'}
    <Tabs {tabs} bind:value={tab} label="Sections" />
    <SegmentedControl
      label="Region"
      {options}
      value={segment}
      onchange={(value) => (segment = value)}
    />
    <Select label="Server" {options} value="long" />
    <Input label="Domain" value={HOST} />
    <div class="flex max-w-48 flex-wrap gap-2">
      <Button>{NAME}</Button>
      <Badge>{NAME}</Badge>
      <StatusBadge meta={{ ...resourceStatus('running'), label: SENTENCE }} />
    </div>
  {:else}
    <RecentBuilds builds={[]} title="Recent builds" />
    <TopList items={[]} format={count} label="Busiest paths" />
    <CapacityList items={[]} format={bytes} label="Memory by service" />
    <MetricPanel title="Error rate" series={[]} from={FROM} to={NOW} format={count} />
    <LiveIsland inline open activities={[activity({ title: '', context: '', message: '' })]} />
    <EmptyState title={`No apps match ${NAME}`} description={SENTENCE} />
    <Metric label="Visitors" value="" />
  {/if}
</div>
