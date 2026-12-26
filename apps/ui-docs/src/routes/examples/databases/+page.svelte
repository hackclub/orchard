<script lang="ts">
  import {
    Button,
    Card,
    ConfirmDialog,
    EmptyState,
    Input,
    Menu,
    MenuItem,
    MenuSeparator,
    Metric,
    NavItem,
    PageHeader,
    Progress,
    Skeleton,
    StatusBadge,
    Table,
    Tabs,
    resourceStatus,
    statusMeta,
    toasts,
    type TableColumn
  } from '@orchardlabs/ui';
  import Example, { type View } from '../Example.svelte';
  import LoadError from '../LoadError.svelte';

  type Backup = { id: string; taken: string; size: string; kind: string; status: string };
  type Database = {
    name: string;
    engine: string;
    status: string;
    usedGb: number;
    limitGb: number;
    connections: number;
    region: string;
    usedBy: string;
    backups: Backup[];
    backingUp?: boolean;
  };

  const ports: Record<string, number> = { Postgres: 5432, MySQL: 3306, Valkey: 6379 };

  const nightly = (size: number): Backup[] =>
    ['Today, 03:00', 'Yesterday, 03:00', '24 Dec, 03:00', '23 Dec, 03:00'].map((taken, i) => ({
      id: `${taken}-${size}`,
      taken,
      size: i === 2 ? 'None' : `${(size * (1 - i * 0.01)).toFixed(1)} GB`,
      kind: 'Nightly',
      status: i === 2 ? 'Failed' : 'Succeeded'
    }));

  let view = $state<View>('filled');
  let collapsed = $state(true);
  let query = $state('');
  let picked = $state('orders');
  let showDetail = $state(false);
  let tab = $state('overview');
  let deleting = $state(false);
  let deleteTarget = $state('');
  let manualBackups = 0;

  let databases = $state<Database[]>([
    {
      name: 'orders',
      engine: 'Postgres 17',
      status: 'running',
      usedGb: 41.6,
      limitGb: 50,
      connections: 38,
      region: 'Helsinki',
      usedBy: 'pantry-api, web',
      backups: nightly(41.6)
    },
    {
      name: 'harvest-festival-volunteer-registration',
      engine: 'Postgres 17',
      status: 'running',
      usedGb: 3.2,
      limitGb: 10,
      connections: 12,
      region: 'Helsinki',
      usedBy: 'harvest-festival-volunteer-registration',
      backups: nightly(3.2)
    },
    {
      name: 'session-cache',
      engine: 'Valkey 8',
      status: 'restarting',
      usedGb: 0.4,
      limitGb: 2,
      connections: 211,
      region: 'Helsinki',
      usedBy: 'web, menu-planner, newsletter',
      backups: []
    },
    {
      name: 'delivery-routes',
      engine: 'Postgres 16',
      status: 'unhealthy',
      usedGb: 18.9,
      limitGb: 20,
      connections: 97,
      region: 'Ashburn',
      usedBy: 'delivery-route-optimizer',
      backups: nightly(18.9)
    },
    {
      name: 'donations-archive-2019-to-2025',
      engine: 'MySQL 8.4',
      status: 'stopped',
      usedGb: 7.7,
      limitGb: 10,
      connections: 0,
      region: 'Ashburn',
      usedBy: 'No apps',
      backups: nightly(7.7)
    }
  ]);

  const shown = $derived(
    databases.filter((database) => database.name.includes(query.trim().toLowerCase()))
  );
  const current = $derived(databases.find((database) => database.name === picked) ?? databases[0]);
  const used = $derived(current ? current.usedGb / current.limitGb : 0);
  const address = $derived(
    current ? `${current.name}.db.riverside.internal:${ports[current.engine.split(' ')[0]]}` : ''
  );
  const nothing = $derived(view === 'empty' || (view === 'filled' && databases.length === 0));

  const tabs = $derived([
    { id: 'overview', label: 'Overview' },
    { id: 'backups', label: 'Backups', count: current?.backups.length },
    { id: 'connect', label: 'Connect' }
  ]);
  const columns: TableColumn<Backup>[] = [
    { id: 'taken', label: 'Taken', width: 'minmax(8rem, 1fr)' },
    { id: 'status', label: 'Status', width: 'max-content' },
    { id: 'size', label: 'Size', numeric: true }
  ];

  function pick(name: string) {
    picked = name;
    showDetail = true;
  }

  function backUp() {
    const target = current;
    if (target.backingUp) return;
    target.backingUp = true;
    setTimeout(() => {
      target.backingUp = false;
      if (!databases.includes(target)) return;
      manualBackups += 1;
      target.backups.unshift({
        id: `manual-${manualBackups}`,
        taken: 'Just now',
        size: `${target.usedGb.toFixed(1)} GB`,
        kind: 'Manual',
        status: 'Succeeded'
      });
      toasts.add({ title: 'Backup finished', color: 'success' });
    }, 1400);
  }

  function restart() {
    const target = current;
    target.status = 'restarting';
    setTimeout(() => (target.status = 'running'), 1600);
  }

  function askToDelete() {
    deleteTarget = current.name;
    deleting = true;
  }

  function remove() {
    databases = databases.filter((database) => database.name !== deleteTarget);
    showDetail = false;
    toasts.add({ title: 'Database deleted', color: 'success' });
  }

  function create() {
    if (view === 'empty') databases = [];
    let n = 1;
    while (databases.some((database) => database.name === `database-${n}`)) n += 1;
    databases.push({
      name: `database-${n}`,
      engine: 'Postgres 17',
      status: 'creating',
      usedGb: 0,
      limitGb: 10,
      connections: 0,
      region: 'Helsinki',
      usedBy: 'No apps',
      backups: []
    });
    const added = databases[databases.length - 1];
    setTimeout(() => (added.status = 'running'), 1600);
    view = 'filled';
    query = '';
    tab = 'overview';
    pick(added.name);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      toasts.add({ title: 'Address copied', color: 'success' });
    } catch {
      tab = 'connect';
      toasts.add({
        title: 'Address not copied',
        description: 'Select it and copy it by hand.',
        color: 'error'
      });
    }
  }
</script>

<Example
  page="Databases"
  uses="NavItem, PageHeader, Tabs, Table, Menu, Progress and ConfirmDialog"
  bind:view
  bind:collapsed
>
  {#if view === 'error'}
    <PageHeader title="Databases" />
    <LoadError
      title="Databases did not load"
      code="GET /databases timed out, request 51c0de88"
      bind:view
    />
  {:else if nothing}
    <PageHeader title="Databases" />
    <Card>
      <EmptyState
        title="No databases yet"
        description="Create one and its address is ready to use in any app."
      >
        <Button variant="primary" onclick={create}>Create database</Button>
      </EmptyState>
    </Card>
  {:else}
    <div class="grid min-w-0 gap-6 @3xl:grid-cols-[15rem_minmax(0,1fr)]">
      <div class={['min-w-0 flex-col gap-4 @3xl:flex', showDetail ? 'hidden' : 'flex']}>
        <div class="flex flex-wrap items-center gap-3">
          <div class="min-w-0 flex-[1_1_8rem]"><PageHeader title="Databases" /></div>
          <Button disabled={view === 'loading'} onclick={create}>Create database</Button>
        </div>
        <Input
          type="search"
          label="Search databases"
          placeholder="orders"
          disabled={view === 'loading'}
          bind:value={query}
        />
        {#if view === 'loading'}
          <div class="flex flex-col gap-1">
            {#each ['55%', '85%', '60%', '70%', '80%'] as width (width)}
              <div class="flex h-9 items-center px-2.5"><Skeleton {width} /></div>
            {/each}
          </div>
        {:else if shown.length}
          <nav class="flex flex-col gap-1" aria-label="Databases">
            {#each shown as database (database.name)}
              <NavItem
                label={database.name}
                active={database === current}
                onclick={() => pick(database.name)}
              >
                {#snippet trailing()}
                  <StatusBadge variant="plain" meta={resourceStatus(database.status)} />
                {/snippet}
              </NavItem>
            {/each}
          </nav>
        {:else}
          <EmptyState title="No databases match “{query}”">
            <Button onclick={() => (query = '')}>Clear search</Button>
          </EmptyState>
        {/if}
      </div>

      <div class={['min-w-0 flex-col gap-6 @3xl:flex', showDetail ? 'flex' : 'hidden']}>
        {#if view === 'loading'}
          <div class="flex flex-col gap-2">
            <Skeleton width="40%" height="1.625rem" />
            <Skeleton width="60%" />
          </div>
          <Skeleton height="2.5rem" rounded="1.25rem" />
          <Card title="Storage">
            <div class="flex flex-col gap-2">
              <Skeleton width="35%" height="0.875rem" />
              <Skeleton height="0.25rem" />
            </div>
          </Card>
          <Card title="Activity">
            <div class="grid grid-cols-2 gap-6">
              {#each { length: 2 } as _, i (i)}
                <div class="flex flex-col gap-2">
                  <Skeleton width="50%" height="0.875rem" />
                  <Skeleton width="35%" height="1.5rem" />
                  <Skeleton width="45%" height="0.75rem" />
                </div>
              {/each}
            </div>
          </Card>
        {:else if current}
          <div class="flex flex-col gap-3">
            <div class="@3xl:hidden">
              <Button size="sm" onclick={() => (showDetail = false)}>All databases</Button>
            </div>
            <div class="flex flex-wrap items-start gap-3">
              <div class="min-w-0 flex-[1_1_18rem]">
                <PageHeader
                  title={current.name}
                  status={resourceStatus(current.status)}
                  description="{current.engine} in {current.region}"
                />
              </div>
              <div class="flex gap-2">
                {#if tab !== 'backups' || current.backups.length}
                  <Button variant="primary" loading={current.backingUp} onclick={backUp}>
                    Back up now
                  </Button>
                {/if}
                <Menu label="Database actions">
                  {#snippet trigger(props)}<Button {...props}>More</Button>{/snippet}
                  <MenuItem onclick={restart}>Restart</MenuItem>
                  <MenuItem onclick={copy}>Copy address</MenuItem>
                  <MenuSeparator />
                  <MenuItem danger onclick={askToDelete}>Delete database</MenuItem>
                </Menu>
              </div>
            </div>
          </div>

          <Tabs label="Database" {tabs} bind:value={tab} />

          {#if tab === 'overview'}
            <Card title="Storage">
              <Progress
                label="{current.usedGb} GB of {current.limitGb} GB"
                value={used * 100}
                tone={used > 0.9 ? 'error' : used > 0.8 ? 'warning' : 'neutral'}
                showValue
                detail={used > 0.8
                  ? `${(current.limitGb - current.usedGb).toFixed(1)} GB left`
                  : undefined}
              />
            </Card>
            <Card title="Activity">
              <div class="grid grid-cols-2 gap-6">
                <Metric label="Connections" value={current.connections} detail="of 250" />
                <Metric
                  label="Last backup"
                  value={current.backups[0]?.taken.split(',')[0] ?? 'None'}
                  detail={current.backups[0]?.size ?? 'Not backed up'}
                />
              </div>
            </Card>
            <Card title="Used by"><p class="text-body wrap-anywhere">{current.usedBy}</p></Card>
          {:else if tab === 'backups'}
            <Table label="Backups" {columns} rows={current.backups} rowKey={(backup) => backup.id}>
              {#snippet cell(backup, column)}
                {#if column.id === 'taken'}
                  <span class="flex flex-col py-1.5">
                    <span>{backup.taken}</span>
                    <span class="text-callout text-muted">{backup.kind}</span>
                  </span>
                {:else if column.id === 'status'}
                  <StatusBadge
                    variant="plain"
                    meta={statusMeta(
                      backup.status === 'Failed' ? 'error' : 'success',
                      backup.status
                    )}
                  />
                {:else}
                  {backup.size}
                {/if}
              {/snippet}
              {#snippet empty()}
                <EmptyState
                  title="No backups yet"
                  description="A backup is a copy you can restore."
                >
                  <Button variant="primary" loading={current.backingUp} onclick={backUp}>
                    Back up now
                  </Button>
                </EmptyState>
              {/snippet}
            </Table>
          {:else}
            <Card title="Address" description="Reachable from apps in this workspace.">
              {#snippet actions()}<Button onclick={copy}>Copy address</Button>{/snippet}
              <p class="font-mono text-callout wrap-anywhere select-all">{address}</p>
            </Card>
          {/if}
        {/if}
      </div>
    </div>
  {/if}
</Example>

<ConfirmDialog
  bind:open={deleting}
  title="Delete {deleteTarget}"
  description="This deletes the data and every backup. Apps that use it stop working."
  confirmLabel="Delete database"
  confirmText={deleteTarget}
  onconfirm={remove}
/>
