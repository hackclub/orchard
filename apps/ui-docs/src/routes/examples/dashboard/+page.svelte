<script lang="ts">
  import {
    Button,
    Card,
    Dialog,
    EmptyState,
    Field,
    Input,
    Metric,
    PageHeader,
    SegmentedControl,
    Select,
    Sheet,
    Skeleton,
    StatusBadge,
    Table,
    resourceStatus,
    toasts,
    type TableColumn
  } from '@orchardlabs/ui';
  import Example, { type View } from '../Example.svelte';
  import LoadError from '../LoadError.svelte';

  type App = {
    name: string;
    repo: string;
    status: string;
    requests: number;
    deployed: string;
    age: number;
  };

  let view = $state<View>('filled');
  let width = $state(1024);
  let query = $state('');
  let nameInput = $state<HTMLInputElement | null>(null);
  let filter = $state('all');
  let opened = $state<App | null>(null);
  let sheetOpen = $state(false);
  let creating = $state(false);
  let name = $state('');
  let branch = $state('main');
  const branches = ['main', 'staging'].map((name) => ({ value: name, label: name }));
  let tried = $state(false);

  let apps = $state<App[]>([
    {
      name: 'harvest-festival-volunteer-registration',
      repo: 'riverside/harvest-festival',
      status: 'running',
      requests: 48210,
      deployed: '3 min ago',
      age: 3
    },
    {
      name: 'web',
      repo: 'riverside/web',
      status: 'running',
      requests: 912480,
      deployed: '18 min ago',
      age: 18
    },
    {
      name: 'menu-planner',
      repo: 'riverside/menu-planner',
      status: 'building',
      requests: 6034,
      deployed: '1 hour ago',
      age: 60
    },
    {
      name: 'delivery-route-optimizer',
      repo: 'riverside/delivery-routes',
      status: 'crashing',
      requests: 1177,
      deployed: '2 hours ago',
      age: 120
    },
    {
      name: 'pantry-api',
      repo: 'riverside/pantry',
      status: 'running',
      requests: 284906,
      deployed: 'Yesterday',
      age: 1440
    },
    {
      name: 'allergen-label-generator-and-print-service',
      repo: 'riverside/kitchen-label-printing-tools',
      status: 'unhealthy',
      requests: 3392,
      deployed: 'Yesterday',
      age: 1500
    },
    {
      name: 'newsletter',
      repo: 'riverside/newsletter',
      status: 'running',
      requests: 20548,
      deployed: '3 days ago',
      age: 4320
    },
    {
      name: 'donations-2025',
      repo: 'riverside/donations',
      status: 'stopped',
      requests: 0,
      deployed: '4 months ago',
      age: 175000
    }
  ]);

  const troubled = (app: App) => ['crashing', 'unhealthy', 'failed'].includes(app.status);
  const filters = [
    { value: 'all', label: 'All' },
    { value: 'running', label: 'Running' },
    { value: 'trouble', label: 'Failing' }
  ];
  const search = $derived(query.trim());
  const shown = $derived(
    apps.filter(
      (app) =>
        app.name.includes(search.toLowerCase()) &&
        (filter === 'all' || (filter === 'running' ? app.status === 'running' : troubled(app)))
    )
  );
  const nothing = $derived.by(() => {
    if (search && filter !== 'all') {
      return {
        title: `No apps match “${search}” with this status`,
        hint: 'Try another name or status.',
        action: 'Clear search and filter'
      };
    }
    if (search) {
      return {
        title: `No apps match “${search}”`,
        hint: 'Try another name.',
        action: 'Clear search'
      };
    }
    return {
      title: 'No apps with this status',
      hint: 'Try another status.',
      action: 'Show all apps'
    };
  });
  const running = $derived(apps.filter((app) => app.status === 'running').length);
  const failing = $derived(apps.filter(troubled).length);
  const total = $derived(apps.reduce((sum, app) => sum + app.requests, 0));
  const nameError = $derived.by(() => {
    if (!tried) return null;
    if (!/^[a-z][a-z0-9-]*$/.test(name)) {
      return 'Start with a letter, then use lowercase letters, numbers and hyphens';
    }
    if (name.length > 63) return 'Use at most 63 characters';
    if (name.endsWith('-')) return 'End with a letter or a number';
    const taken = view !== 'empty' && apps.some((app) => app.name === name);
    return taken ? 'Another app already uses this name' : null;
  });

  const wide = $derived(width >= 560);
  const columns = $derived<TableColumn<App>[]>([
    { id: 'name', label: 'App', sortable: true, width: 'minmax(0, 1fr)' },
    { id: 'status', label: 'Status', width: wide ? '8rem' : 'max-content' },
    ...(wide
      ? ([
          { id: 'requests', label: 'Requests today', numeric: true, sortable: true },
          {
            id: 'deployed',
            label: 'Last deploy',
            width: '8rem',
            sortable: true,
            sortValue: (app) => app.age
          }
        ] satisfies TableColumn<App>[])
      : [])
  ]);

  function open(app: App) {
    opened = app;
    sheetOpen = true;
  }

  function settle(app: App, status: string) {
    app.status = status;
    setTimeout(() => (app.status = 'running'), 1600);
  }

  function restart() {
    const app = apps.find((other) => other.name === opened?.name);
    if (!app) return;
    settle(app, 'restarting');
    sheetOpen = false;
    toasts.add({ title: 'App restarting', color: 'info' });
  }

  function newApp() {
    name = '';
    branch = 'main';
    tried = false;
    creating = true;
  }

  function create(event: SubmitEvent) {
    event.preventDefault();
    if (!creating) return;
    tried = true;
    if (nameError) return nameInput?.focus();
    tried = false;
    if (view === 'empty') apps = [];
    apps.unshift({
      name,
      repo: `riverside/${name}`,
      status: 'building',
      requests: 0,
      deployed: 'Just now',
      age: 0
    });
    settle(apps[0], 'building');
    view = 'filled';
    query = '';
    filter = 'all';
    creating = false;
    toasts.add({ title: 'App created', color: 'success' });
  }

  function clear() {
    query = '';
    filter = 'all';
  }
</script>

<Example
  page="Apps"
  uses="Sidebar, PageHeader, Metric, Table, Sheet, Dialog and EmptyState"
  bind:view
>
  <PageHeader title="Your apps" collapse={false}>
    {#snippet actions()}
      {#if view === 'filled' || view === 'loading'}<Button variant="primary" onclick={newApp}
          >Create app</Button
        >{/if}
    {/snippet}
  </PageHeader>

  {#if view === 'error'}
    <LoadError title="Apps did not load" code="GET /apps timed out, request 7f3a91c2" bind:view />
  {:else if view === 'empty'}
    <Card>
      <EmptyState title="No apps yet" description="Connect a repository and it goes live on push.">
        <Button variant="primary" onclick={newApp}>Create app</Button>
      </EmptyState>
    </Card>
  {:else}
    <Card padding="lg">
      <div class="grid grid-cols-2 gap-6 @3xl:grid-cols-4">
        {#if view === 'loading'}
          {#each { length: 4 } as _, i (i)}
            <div class="flex flex-col gap-2">
              <Skeleton width="60%" height="0.875rem" />
              <Skeleton width="45%" height="1.75rem" />
              <Skeleton width="75%" height="0.75rem" />
            </div>
          {/each}
        {:else}
          <Metric
            label="Running"
            value={running}
            detail="of {apps.length} {apps.length === 1 ? 'app' : 'apps'}"
          />
          <Metric
            label="Failing"
            value={failing}
            tone={failing ? 'error' : 'success'}
            detail={failing ? 'Crashing or unhealthy' : 'All healthy'}
          />
          <Metric label="Requests" value={total.toLocaleString('en')} detail="Since midnight" />
          <Metric label="Storage" value={318} unit="GB" detail="of 500 GB" />
        {/if}
      </div>
    </Card>

    <div class="flex min-w-0 flex-col gap-3" bind:clientWidth={width}>
      <div class="flex flex-wrap items-center gap-2">
        <div class="min-w-48 flex-1">
          <Input
            type="search"
            label="Search apps"
            placeholder="menu-planner"
            disabled={view === 'loading'}
            bind:value={query}
          />
        </div>
        <SegmentedControl
          focusRing="slide"
          label="Filter by status"
          options={filters}
          bind:value={filter}
        />
      </div>
      <Table
        label="Apps"
        {columns}
        rows={view === 'loading' ? [] : shown}
        loading={view === 'loading'}
        loadingRows={8}
        rowKey={(app) => app.name}
        rowLabel={(app) => app.name}
        onRowClick={open}
      >
        {#snippet cell(app, column)}
          {#if column.id === 'name'}
            <span class="flex min-w-0 flex-col py-1.5">
              <span class="font-medium wrap-anywhere">{app.name}</span>
              <span class="text-callout wrap-anywhere text-muted">
                {wide ? app.repo : app.deployed}
              </span>
            </span>
          {:else if column.id === 'status'}
            <span class="pointer-events-none">
              <StatusBadge variant="plain" meta={resourceStatus(app.status)} />
            </span>
          {:else if column.id === 'requests'}
            {app.requests.toLocaleString('en')}
          {:else}
            <span class="text-muted">{app.deployed}</span>
          {/if}
        {/snippet}
        {#snippet empty()}
          <EmptyState title={nothing.title} description={nothing.hint}>
            <Button onclick={clear}>{nothing.action}</Button>
          </EmptyState>
        {/snippet}
      </Table>
    </div>
  {/if}
</Example>

<Sheet bind:open={sheetOpen} title={opened?.name} description={opened?.repo}>
  {#if opened}
    <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-body">
      <dt class="text-muted">Status</dt>
      <dd><StatusBadge variant="plain" meta={resourceStatus(opened.status)} /></dd>
      <dt class="text-muted">Address</dt>
      <dd class="font-mono text-callout wrap-anywhere">{opened.name}.riverside.example</dd>
      <dt class="text-muted">Requests today</dt>
      <dd class="tabular-nums">{opened.requests.toLocaleString('en')}</dd>
      <dt class="text-muted">Last deploy</dt>
      <dd>{opened.deployed}</dd>
    </dl>
  {/if}
  {#snippet footer()}
    <Button onclick={() => (sheetOpen = false)}>Close</Button>
    <Button variant="primary" onclick={restart}>Restart app</Button>
  {/snippet}
</Sheet>

<Dialog bind:open={creating} title="Create app" description="The first build starts right away.">
  <form id="new-app" class="flex flex-col gap-4" novalidate onsubmit={create}>
    <Field
      label="Name"
      hint="Becomes part of the address"
      error={nameError}
      messageAlign="text"
      required
    >
      <Input
        bind:value={name}
        bind:element={nameInput}
        placeholder="menu-planner"
        autocomplete="off"
      />
    </Field>
    <Field label="Branch" hint="Every push to it deploys" messageAlign="text">
      <Select bind:value={branch} options={branches} />
    </Field>
  </form>
  {#snippet footer()}
    <Button onclick={() => (creating = false)}>Cancel</Button>
    <Button variant="primary" type="submit" form="new-app">Create app</Button>
  {/snippet}
</Dialog>
