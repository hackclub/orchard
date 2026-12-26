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
    StatusDot,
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
  };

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
  let backingUp = $state(false);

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
    current
      ? `${current.name}.db.riverside.internal:${current.engine.startsWith('My') ? 3306 : 5432}`
      : ''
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
    backingUp = true;
    setTimeout(() => {
      target.backups.unshift({
        id: crypto.randomUUID(),
        taken: 'Just now',
        size: `${target.usedGb.toFixed(1)} GB`,
        kind: 'Manual',
        status: 'Succeeded'
      });
      backingUp = false;
      toasts.add({ title: `Backed up ${target.name}`, color: 'success' });
    }, 1400);
  }

  function restart() {
    const target = current;
    target.status = 'restarting';
    setTimeout(() => (target.status = 'running'), 1600);
  }

  function remove() {
    const { name } = current;
    databases = databases.filter((database) => database.name !== name);
    showDetail = false;
    toasts.add({ title: `Deleted ${name}`, color: 'success' });
  }

  function create() {
    let n = 1;
    while (databases.some((database) => database.name === `database-${n}`)) n += 1;
    if (view === 'empty') databases = [];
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
        <PageHeader title="Databases" collapse={false}>
          {#snippet actions()}
            <Button
              size="sm"
              aria-label="Create database"
              disabled={view === 'loading'}
              onclick={create}>Create</Button
            >
          {/snippet}
        </PageHeader>
        <Input
          type="search"
          label="Search databases"
          placeholder="Search, like orders"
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
                  {@const meta = resourceStatus(database.status)}
                  {#if meta.kind === 'success'}
                    <StatusDot {meta} label={meta.label} />
                  {:else}
                    <StatusBadge variant="plain" {meta} />
                  {/if}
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
                <Button variant="primary" loading={backingUp} onclick={backUp}>Back up now</Button>
                <Menu label="Database actions">
                  {#snippet trigger(props)}<Button {...props}>More</Button>{/snippet}
                  <MenuItem onclick={restart}>Restart</MenuItem>
                  <MenuItem onclick={copy}>Copy address</MenuItem>
                  <MenuSeparator />
                  <MenuItem danger onclick={() => (deleting = true)}>Delete database</MenuItem>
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
                  description="Back up now to keep a copy you can restore."
                />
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

{#if current}
  <ConfirmDialog
    bind:open={deleting}
    title="Delete {current.name}"
    description="This deletes the data and every backup. Apps that use it stop working."
    confirmLabel="Delete database"
    confirmText={current.name}
    onconfirm={remove}
  />
{/if}
