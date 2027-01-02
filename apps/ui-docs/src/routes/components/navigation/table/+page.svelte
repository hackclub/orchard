<script lang="ts">
  import {
    Button,
    CellFacts,
    IconButton,
    StatusDot,
    Table,
    resourceStatus,
    type TableColumn,
    type TableSort
  } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { ArrowUpToLine, Trash2 } from 'lucide-svelte';

  type Service = { name: string; image: string; region: string; memory: number; updated: string };

  const services: Service[] = [
    {
      name: 'web',
      image: 'flavortown/web:9f3c2ab17e4d',
      region: 'us-east',
      memory: 512,
      updated: '2 min ago'
    },
    {
      name: 'background-image-processing-worker-high-priority',
      image: 'flavortown/background-image-processing-worker-high-priority:4be01c77d2a9',
      region: 'us-east',
      memory: 2048,
      updated: '1 hour ago'
    },
    {
      name: 'api',
      image: 'flavortown/api:9f3c2ab17e4d',
      region: 'eu-central',
      memory: 1024,
      updated: 'Yesterday'
    },
    {
      name: 'cron',
      image: 'flavortown/cron:71aa0e3f5c18',
      region: 'us-west',
      memory: 256,
      updated: '3 days ago'
    }
  ];

  const columns: TableColumn<Service>[] = [
    { id: 'name', label: 'Name', width: 'minmax(9rem, 1.5fr)', sortable: true },
    { id: 'image', label: 'Image', width: 'minmax(9rem, 1.5fr)' },
    { id: 'region', label: 'Region', sortable: true },
    { id: 'updated', label: 'Updated' },
    { id: 'memory', label: 'Memory (MB)', numeric: true, sortable: true }
  ];
  const short = columns.filter((column) => column.id !== 'image');

  const stepped: TableColumn<Service>[] = [
    { id: 'name', label: 'Name', width: 'minmax(0, 1fr)' },
    { id: 'memory', label: 'Memory (MB)', width: '7.5rem', numeric: true },
    { id: 'region', label: 'Region', width: '7rem', from: 'sm' },
    { id: 'updated', label: 'Updated', width: '8rem', from: 'md' }
  ];

  const mixed: TableColumn<Service>[] = [
    ...stepped,
    { id: 'version', label: 'Version', width: '8rem', from: 'lg' }
  ];

  const history = Array.from({ length: 24 }, (_, i) => ({
    build: `#${412 - i}`,
    branch: i % 5 === 3 ? 'feat/rewrite-the-image-resizing-pipeline' : 'main',
    seconds: 41 + ((i * 37) % 90)
  }));
  const buildColumns: TableColumn<(typeof history)[number]>[] = [
    { id: 'build', label: 'Build', width: '6rem' },
    { id: 'branch', label: 'Branch', sortable: true },
    { id: 'seconds', label: 'Seconds', numeric: true, sortable: true }
  ];

  const makeRuns = () =>
    Array.from({ length: 1000 }, (_, i) => ({
      run: `Run ${1000 - i}`,
      note: i % 7 === 2 ? 'Retried after the registry timed out, then passed' : 'Passed',
      seconds: 12 + ((i * 53) % 240)
    }));
  const runColumns: TableColumn<ReturnType<typeof makeRuns>[number]>[] = [
    { id: 'run', label: 'Run', width: '7rem' },
    { id: 'note', label: 'Result', width: 'minmax(7rem, 1fr)' },
    { id: 'seconds', label: 'Seconds', numeric: true }
  ];
  let runs = $state.raw(makeRuns());
  let few = $state(false);
  let opens = $state(false);
  let openRun = $state('none');

  let sort = $state<TableSort | null>({ id: 'memory', dir: 'desc' });
  let picked = $state('api');
  let running = $state(services);

  const props = [
    {
      name: 'columns',
      type: 'TableColumn[]',
      description:
        'id and label, plus width, align, numeric, sortable, sortValue and from: sm, md or lg, how wide the table must be to show the column.'
    },
    { name: 'rows', type: 'T[]', description: 'The items to list.' },
    {
      name: 'rowKey',
      type: '(item, index) => unknown',
      description:
        'Names each row, so it moves and keeps focus when the list is loaded again in another order.'
    },
    { name: 'cell', type: 'Snippet<[T, TableColumn, number]>', description: 'Draws one cell.' },
    {
      name: 'row',
      type: 'Snippet<[T, number]>',
      description: 'Draws all cells of a row. Put data-from on the td of a column that has from.'
    },
    {
      name: 'actions',
      type: 'Snippet<[T, number]>',
      description: 'Controls at the end of each row.'
    },
    {
      name: 'rowHref, onRowClick',
      type: 'function',
      description: 'Makes the whole row a link or a button.'
    },
    {
      name: 'sort',
      type: 'TableSort | null',
      default: 'null',
      description: 'The sorted column and direction. Bindable.'
    },
    {
      name: 'onsort',
      type: '(sort) => void',
      description: 'Hands sorting to you, for lists sorted by a server.'
    },
    {
      name: 'loading',
      type: 'boolean',
      default: 'false',
      description: 'Placeholder rows, or dimmed rows when there are some already.'
    },
    {
      name: 'sample',
      type: 'T[]',
      description: 'Made-up rows that give the placeholders their exact shape while it loads.'
    },
    {
      name: 'emptyText',
      type: 'string',
      default: "'Nothing here yet'",
      description: 'The line shown when there are no rows.'
    },
    {
      name: 'maxHeight',
      type: 'string',
      description:
        'Scrolls inside, under a fixed header. From 200 rows, only the rows in view are drawn.'
    },
    {
      name: 'columnMin',
      type: 'string',
      default: "'7rem'",
      description: 'How narrow a flexible column gets before the table scrolls sideways.'
    }
  ];

  const keys = [
    { keys: ['Tab'], action: 'Moves through headers, rows and actions' },
    { keys: ['Enter', 'Space'], action: 'Sorts by the focused column' },
    { keys: ['Enter'], action: 'Opens the focused row' }
  ];
</script>

{#snippet iconButton(Icon: typeof Trash2, label: string, onclick: () => void)}
  <IconButton icon={Icon} {label} {onclick} />
{/snippet}

<ComponentDoc
  title="Table"
  {props}
  guide={['Line numbers up on the right.', 'Mix units inside one column.']}
  {keys}
>
  <StateGrid columns={1}>
    <State label="Sorted by memory, with long values cut short and shown in full on hover or focus">
      <div class="w-full min-w-0" data-testid="sorted">
        <Table
          {columns}
          rows={services}
          rowKey={(service) => service.name}
          bind:sort
          label="Services"
        />
      </div>
    </State>
    <State label="Rows that open, with actions of their own">
      <div class="w-full min-w-0" data-testid="actions">
        <Table
          columns={short}
          rows={running}
          rowKey={(service) => service.name}
          rowLabel={(service) => `Open ${service.name}`}
          rowSelected={(service) => service.name === picked}
          onRowClick={(service) => (picked = service.name)}
          emptyText="All services removed"
          label="Services with actions"
        >
          {#snippet actions(service)}
            {@render iconButton(ArrowUpToLine, `Move ${service.name} to the top`, () => {
              running = [service, ...running.filter((other) => other !== service)];
            })}
            {@render iconButton(Trash2, `Remove ${service.name}`, () => {
              running = running.filter((other) => other !== service);
            })}
          {/snippet}
        </Table>
      </div>
    </State>
    <State label="Scrolling under a fixed header">
      <div class="w-full min-w-0" data-testid="scrolling">
        <Table
          columns={buildColumns}
          rows={history}
          rowKey={(build) => build.build}
          maxHeight="16rem"
          dense
          label="Builds"
        />
      </div>
    </State>
    <State label="1,000 rows, drawn as you scroll. Open run: {openRun}">
      <div class="grid w-full min-w-0 gap-3" data-testid="long">
        <Table
          columns={runColumns}
          rows={few ? runs.slice(0, 150) : runs}
          maxHeight="16rem"
          label="Runs"
          onRowClick={opens ? (run) => (openRun = run.run) : undefined}
        >
          {#snippet cell(run, column)}
            {#if column.id === 'note'}
              <span class="py-2">{run.note}</span>
            {:else}
              {#if column.id === 'run'}<StatusDot meta={resourceStatus('running')} />{/if}
              <span>{run[column.id as 'run' | 'seconds']}</span>
            {/if}
          {/snippet}
        </Table>
        <div class="flex flex-wrap gap-2">
          <Button size="sm" onclick={() => (runs = makeRuns())}>Load again</Button>
          <Button size="sm" onclick={() => (opens = !opens)}
            >{opens ? 'Stop rows opening' : 'Let rows open'}</Button
          >
          <Button size="sm" onclick={() => (few = !few)}>{few ? 'Show all' : 'Show 150'}</Button>
        </div>
      </div>
    </State>
    <State label="Fewer columns when narrow">
      <div class="w-full min-w-0" data-testid="stepped">
        <Table columns={stepped} rows={services} label="Services that fit" />
      </div>
    </State>
    <State
      label="Hidden columns under the name, with CellFacts. Each fact shows while its own column is hidden"
    >
      <div class="grid w-full min-w-0 gap-(--gap-field)" data-testid="facts">
        {#each ['28rem', '36rem', '44rem'] as width (width)}
          <div class="min-w-0" style:max-width={width}>
            <Table columns={mixed} rows={services} label="Services with facts, {width} wide">
              {#snippet cell(service, column)}
                {#if column.id === 'name'}
                  <CellFacts
                    facts={[
                      { text: service.region, until: 'sm' },
                      service.updated,
                      { text: service.image.split(':')[1], until: 'lg' }
                    ]}><span class="py-2 wrap-anywhere">{service.name}</span></CellFacts
                  >
                {:else if column.id === 'version'}
                  {service.image.split(':')[1]}
                {:else}
                  {service[column.id as 'memory' | 'region' | 'updated']}
                {/if}
              {/snippet}
            </Table>
          </div>
        {/each}
      </div>
    </State>
    <State label="Compact">
      <div class="w-full min-w-0" data-testid="compact">
        <Table columns={short} rows={services} compact dense label="Services, compact" />
      </div>
    </State>
    <State label="Without its own surface">
      <div class="w-full min-w-0" data-testid="flush">
        <Table
          columns={short}
          rows={services}
          rowKey={(service) => service.name}
          rowHref={(service) => `#${service.name}`}
          inset={false}
          label="Services, flush"
        />
      </div>
    </State>
    <State label="Loading for the first time">
      <div class="w-full min-w-0" data-testid="loading">
        <Table {columns} rows={[]} loading loadingRows={4} label="Services, loading" />
      </div>
    </State>
    <State label="Loading again with rows in place">
      <div class="w-full min-w-0">
        <Table columns={short} rows={services.slice(0, 2)} loading label="Services, refreshing" />
      </div>
    </State>
    <State label="Empty">
      <div class="w-full min-w-0" data-testid="empty">
        <Table {columns} rows={[]} emptyText="No services yet" label="Services, empty" />
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <Table
        label="Memory"
        rows={[
          { id: 'web', memory: 512 },
          { id: 'api', memory: 1024 }
        ]}
        columns={[
          { id: 'id', label: 'Service' },
          { id: 'memory', label: 'Memory (MB)', numeric: true }
        ]}
      />
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <Table
        label="Memory"
        rows={[
          { id: 'web', memory: '512 MB' },
          { id: 'api', memory: '1 GB of RAM' }
        ]}
        columns={[
          { id: 'id', label: 'Service' },
          { id: 'memory', label: 'Memory' }
        ]}
      />
    </div>
  {/snippet}
</ComponentDoc>
