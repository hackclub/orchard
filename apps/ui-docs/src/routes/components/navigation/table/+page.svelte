<script lang="ts">
  import { Table, type TableColumn, type TableSort } from '@orchardlabs/ui';
  import { ArrowUpToLine, Trash2 } from 'lucide-svelte';
  import { ComponentDoc, State } from '$lib';

  type Service = { name: string; image: string; region: string; memory: number; updated: string };

  const services: Service[] = [
    {
      name: 'web',
      image: 'registry.example.com/flavortown/web:9f3c2ab17e4d',
      region: 'us-east',
      memory: 512,
      updated: '2 min ago'
    },
    {
      name: 'background-image-processing-worker-high-priority',
      image:
        'registry.example.com/flavortown/background-image-processing-worker-high-priority:4be01c77d2a9',
      region: 'us-east',
      memory: 2048,
      updated: '1 hour ago'
    },
    {
      name: 'api',
      image: 'registry.example.com/flavortown/api:9f3c2ab17e4d',
      region: 'eu-central',
      memory: 1024,
      updated: 'Yesterday'
    },
    {
      name: 'cron',
      image: 'registry.example.com/flavortown/cron:71aa0e3f5c18',
      region: 'us-west',
      memory: 256,
      updated: '3 days ago'
    }
  ];

  const columns: TableColumn<Service>[] = [
    { id: 'name', label: 'Name', sortable: true },
    { id: 'image', label: 'Image', width: 'minmax(9rem, 2fr)' },
    { id: 'region', label: 'Region', sortable: true },
    { id: 'updated', label: 'Updated' },
    { id: 'memory', label: 'Memory (MB)', numeric: true, sortable: true }
  ];
  const short = columns.filter((column) => column.id !== 'image');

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

  let sort = $state<TableSort | null>({ id: 'memory', dir: 'desc' });
  let picked = $state('api');
  let running = $state(services);

  const usage = `<script lang="ts">
  import { Table, type TableColumn } from '@orchardlabs/ui';

  type Service = { name: string; region: string; memory: number };

  const columns: TableColumn<Service>[] = [
    { id: 'name', label: 'Name', sortable: true },
    { id: 'region', label: 'Region', sortable: true },
    { id: 'memory', label: 'Memory (MB)', numeric: true, sortable: true }
  ];
  let { services, loading }: { services: Service[]; loading: boolean } = $props();
<${'/script'}>

<Table {columns} rows={services} rowKey={(s) => s.name} {loading} label="Services">
  {#snippet actions(service)}
    <button type="button" aria-label="Restart {service.name}">Restart</button>
  {/snippet}
</Table>`;

  const props = [
    {
      name: 'columns',
      type: 'TableColumn[]',
      description: 'id and label, plus width, align, numeric, sortable and sortValue.'
    },
    { name: 'rows', type: 'T[]', description: 'The items to list.' },
    { name: 'cell', type: 'Snippet<[T, TableColumn, number]>', description: 'Draws one cell.' },
    { name: 'row', type: 'Snippet<[T, number]>', description: 'Draws all cells of a row.' },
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
      name: 'emptyText',
      type: 'string',
      default: "'Nothing here yet'",
      description: 'The line shown when there are no rows.'
    },
    { name: 'maxHeight', type: 'string', description: 'Scrolls inside, under a fixed header.' },
    {
      name: 'columnMin',
      type: 'string',
      default: "'7rem'",
      description: 'How narrow a flexible column gets before the table scrolls sideways.'
    }
  ];
</script>

{#snippet iconButton(Icon: typeof Trash2, label: string, onclick: () => void)}
  <button
    type="button"
    class="grid size-8 place-items-center rounded-control text-muted hover:bg-active hover:text-fg"
    aria-label={label}
    title={label}
    {onclick}
  >
    <Icon size={16} />
  </button>
{/snippet}

<ComponentDoc title="Table" description="Lists things that share the same columns." {usage} {props}>
  <div class="grid gap-6">
    <State label="Sorted by memory, with long values cut short and shown in full on hover">
      <div class="w-0 min-w-0 flex-1" data-testid="sorted">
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
      <div class="w-0 min-w-0 flex-1" data-testid="actions">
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
      <div class="w-0 min-w-0 flex-1" data-testid="scrolling">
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
    <State label="Loading for the first time">
      <div class="w-0 min-w-0 flex-1" data-testid="loading">
        <Table {columns} rows={[]} loading loadingRows={4} label="Services, loading" />
      </div>
    </State>
    <State label="Loading again with rows in place">
      <div class="w-0 min-w-0 flex-1">
        <Table columns={short} rows={services.slice(0, 2)} loading label="Services, refreshing" />
      </div>
    </State>
    <State label="Empty">
      <div class="w-0 min-w-0 flex-1" data-testid="empty">
        <Table {columns} rows={[]} emptyText="No services yet" label="Services, empty" />
      </div>
    </State>
  </div>
</ComponentDoc>
