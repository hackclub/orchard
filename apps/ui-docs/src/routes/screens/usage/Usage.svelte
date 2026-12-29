<script lang="ts">
  import {
    ActionRow,
    Alert,
    Avatar,
    Breadcrumbs,
    Button,
    Card,
    CheckList,
    CommandSnippet,
    Dialog,
    DialogIntro,
    EmptyState,
    Field,
    Input,
    Metric,
    Progress,
    ResourceHeader,
    SearchField,
    SegmentedControl,
    SettingsList,
    Skeleton,
    StatusBadge,
    Table,
    Tabs,
    ToneTile,
    TopList,
    Widget,
    statusMeta,
    toasts,
    type TableColumn,
    type TableSort
  } from '@orchardlabs/ui';
  import { Activity, BarChart3, Gauge, Pencil, Plus, Users } from 'lucide-svelte';
  import Shell from '../Shell.svelte';

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  type Tab = 'organization' | 'yours' | 'members' | 'right-sizing';
  type Range = '1h' | '24h' | '7d';
  type Verdict = 'under' | 'over' | 'ok';
  type Tone = 'neutral' | 'warning' | 'error';
  type Limit = number | 'default' | 'unlimited';
  type Limits = { cpu: Limit; memory: Limit };
  type Tile = {
    label: string;
    value: string;
    unit?: string;
    detail: string;
    tone?: Tone;
    ratio?: number;
  };
  type Member = {
    id: string;
    name: string;
    email: string;
    role: string;
    imageUrl?: string;
    cpu: number;
    memory: number;
    limits: Limits;
  };
  type Workload = {
    id: string;
    name: string;
    project: string;
    kind: string;
    cpu: number;
    cpuUsed: number;
    memory: number;
    memoryUsed: number;
    verdict: Verdict;
  };

  const Gi = 1024;
  const cap = { cpu: 64000, memory: 128 * Gi, pods: 200, services: 100 };

  const projects = [
    { id: 'flavortown', label: 'flavortown', cpu: 4500, memory: 11 * Gi, pods: 13 },
    { id: 'terra', label: 'terra', cpu: 4250, memory: 6.75 * Gi, pods: 7 },
    { id: 'hackclub-site', label: 'hackclub-site', cpu: 3500, memory: 6.5 * Gi, pods: 7 },
    { id: 'mercury', label: 'Mercury', cpu: 1000, memory: Gi, pods: 3 },
    { id: 'slack-bots', label: 'slack-bots', cpu: 0, memory: 0, pods: 0 }
  ];

  const mine = [
    { id: 'postgres-preview', label: 'hackclub-site / postgres-preview', cpu: 500, memory: Gi },
    { id: 'orpheus-bot', label: 'slack-bots / orpheus-bot', cpu: 0, memory: 0 }
  ];

  const none = (): Limits => ({ cpu: 'default', memory: 'default' });
  const people: Member[] = [
    {
      id: 'dedeab65-8f0e-4789-80a3-217e96f34e30',
      name: 'Max Ward',
      email: 'maxw@example.test',
      role: 'Member',
      cpu: 4500,
      memory: 11 * Gi,
      limits: none()
    },
    {
      id: '0a7cea63-6213-459b-83e9-1beda74aa66f',
      name: 'Olive Park',
      email: 'olive@example.test',
      role: 'Member',
      cpu: 4250,
      memory: 6.75 * Gi,
      limits: none()
    },
    {
      id: 'f8bd5e10-7ac0-4999-8f3a-fdafb016a72c',
      name: 'Kai Nakamura',
      email: 'kai@example.test',
      role: 'Admin',
      cpu: 3000,
      memory: 5.5 * Gi,
      limits: none()
    },
    {
      id: '8d2c284b-9fe9-4000-81dd-173276709d54',
      name: 'Dana Lund',
      email: 'dld@example.test',
      role: 'Member',
      cpu: 1000,
      memory: Gi,
      limits: none()
    },
    {
      id: '781429da-0d97-4a92-8106-da338fa19aa0',
      name: 'Alfie Doe',
      email: 'alfd@example.test',
      role: 'Owner',
      imageUrl: '/screens/alfd.webp',
      cpu: 500,
      memory: Gi,
      limits: none()
    }
  ];

  const measured: Record<
    string,
    { cpu: number; memory: number; used: Record<Range, [cpu: number, memory: number]> }
  > = {
    'hackclub-site/web': {
      cpu: 1000,
      memory: 2 * Gi,
      used: { '1h': [118, 1610], '24h': [153, 1945], '7d': [204, 1980] }
    },
    'terra/worker': {
      cpu: 500,
      memory: 256,
      used: { '1h': [48, 243], '24h': [55, 251], '7d': [71, 253] }
    },
    'hackclub-site/api': {
      cpu: 500,
      memory: 512,
      used: { '1h': [41, 172], '24h': [55, 189], '7d': [92, 214] }
    },
    'terra/terra-client': {
      cpu: 500,
      memory: 512,
      used: { '1h': [38, 180], '24h': [55, 189], '7d': [64, 201] }
    },
    'terra/game-server': {
      cpu: 2000,
      memory: 4 * Gi,
      used: { '1h': [860, 2790], '24h': [1131, 3045], '7d': [1874, 3410] }
    },
    'flavortown/web': {
      cpu: 500,
      memory: 2 * Gi,
      used: { '1h': [244, 1380], '24h': [320, 1470], '7d': [371, 1528] }
    },
    'flavortown/api': {
      cpu: 500,
      memory: 512,
      used: { '1h': [52, 184], '24h': [55, 189], '7d': [88, 226] }
    },
    'flavortown/shipwright': {
      cpu: 500,
      memory: 512,
      used: { '1h': [29, 171], '24h': [55, 189], '7d': [60, 192] }
    },
    'Mercury/site': {
      cpu: 500,
      memory: 512,
      used: { '1h': [33, 166], '24h': [55, 189], '7d': [79, 208] }
    },
    'Mercury/mailer': {
      cpu: 250,
      memory: 256,
      used: { '1h': [2, 46], '24h': [5, 101], '7d': [18, 112] }
    },
    'terra/terra-nephthys': {
      cpu: 500,
      memory: 512,
      used: { '1h': [44, 178], '24h': [55, 189], '7d': [67, 195] }
    }
  };

  const seed = () => (view === 'empty' ? people.map((p) => ({ ...p, cpu: 0, memory: 0 })) : people);

  let tab = $state<Tab>('organization');
  let range = $state<Range>('24h');
  let projectMetric = $state<'cpu' | 'memory' | 'pods'>('cpu');
  let mineMetric = $state<'cpu' | 'memory'>('cpu');
  let members = $state(seed());
  let standard = $state<Limits>({ cpu: 'unlimited', memory: 'unlimited' });
  let memberQuery = $state('');
  let memberSort = $state<TableSort | null>({ id: 'cpu', dir: 'desc' });
  let workloadQuery = $state('');
  let workloadSort = $state<TableSort | null>({ id: 'verdict', dir: 'asc' });
  let verdict = $state<'all' | Verdict>('all');
  let width = $state(1000);

  let editing = $state(false);
  let editingId = $state<string | null>(null);
  let modes = $state({ cpu: 'custom', memory: 'custom' });
  let amounts = $state<{ cpu: string | number; memory: string | number }>({ cpu: '', memory: '' });
  let tried = $state(false);

  const narrow = $derived(width < 640);
  const tabs = [
    { id: 'organization' as const, label: 'Organization', icon: Activity },
    { id: 'yours' as const, label: 'Yours', icon: Gauge },
    { id: 'members' as const, label: 'Members', icon: Users },
    { id: 'right-sizing' as const, label: 'Right-sizing', icon: BarChart3 }
  ];
  const ranges = ['1h', '24h', '7d'].map((value) => ({ value, label: value }));
  const metrics = [
    { value: 'cpu', label: 'CPU' },
    { value: 'memory', label: 'Memory' },
    { value: 'pods', label: 'Pods' }
  ];
  const verdicts = {
    ok: statusMeta('success', 'Right-sized'),
    under: statusMeta('error', 'Under-provisioned'),
    over: statusMeta('warning', 'Over-provisioned')
  };
  const rank = { under: 0, over: 1, ok: 2 };

  const round = (n: number) => String(Number(n.toFixed(2)));
  const pods = (n: number) => String(n);
  function cpu(milli: number) {
    if (milli < 1000) return `${Math.round(milli)}m`;
    return milli === 1000 ? '1 core' : `${round(milli / 1000)} cores`;
  }
  function memory(mi: number) {
    if (!mi) return '0 B';
    return mi < Gi ? `${round(mi)} Mi` : `${round(mi / Gi)} Gi`;
  }
  const formats = { cpu, memory, pods };

  function split(amount: string) {
    const [value, unit] = amount.split(' ');
    return { value, unit };
  }
  const tone = (ratio: number): Tone =>
    ratio >= 0.9 ? 'error' : ratio >= 0.75 ? 'warning' : 'neutral';

  function capped(label: string, used: number, max: number, format: (n: number) => string): Tile {
    const ratio = used / max;
    return {
      label,
      ...split(format(used)),
      detail: `of ${format(max)} · ${Math.round(ratio * 100)}%`,
      tone: tone(ratio),
      ratio
    };
  }
  const total = <T>(items: T[], pick: (item: T) => number) =>
    items.reduce((sum, item) => sum + pick(item), 0);

  const reserved = {
    cpu: total(projects, (p) => p.cpu),
    memory: total(projects, (p) => p.memory)
  };

  const orgTiles = [
    capped('CPU reserved', reserved.cpu, cap.cpu, cpu),
    capped('Memory reserved', reserved.memory, cap.memory, memory),
    capped(
      'Pods',
      total(projects, (p) => p.pods),
      cap.pods,
      pods
    ),
    capped('Services', 22, cap.services, pods)
  ];

  const mineTiles: Tile[] = [
    {
      label: 'CPU you can still assign',
      ...split(cpu(cap.cpu - reserved.cpu)),
      detail: `${cpu(total(mine, (m) => m.cpu))} used by you · ${cpu(cap.cpu)} in total`,
      ratio: reserved.cpu / cap.cpu
    },
    {
      label: 'Memory you can still assign',
      ...split(memory(cap.memory - reserved.memory)),
      detail: `${memory(total(mine, (m) => m.memory))} used by you · ${memory(cap.memory)} in total`,
      ratio: reserved.memory / cap.memory
    }
  ];

  function limitOf(member: Member, kind: 'cpu' | 'memory') {
    const own = member.limits[kind] === 'default' ? standard[kind] : member.limits[kind];
    return typeof own === 'number' ? own : null;
  }
  function limitText(member: Member, kind: 'cpu' | 'memory') {
    const limit = limitOf(member, kind);
    if (limit === null) return 'Unlimited';
    return formats[kind](limit) + (member.limits[kind] === 'default' ? ' · default' : '');
  }
  function standardText(kind: 'cpu' | 'memory') {
    const limit = standard[kind];
    return typeof limit === 'number' ? formats[kind](limit) : 'Unlimited';
  }

  const memberTiles = $derived([
    capped(
      'CPU allocated to members',
      total(members, (m) => limitOf(m, 'cpu') ?? m.cpu),
      cap.cpu,
      cpu
    ),
    capped(
      'Memory allocated to members',
      total(members, (m) => limitOf(m, 'memory') ?? m.memory),
      cap.memory,
      memory
    )
  ]);

  const memberColumns = $derived<TableColumn<Member>[]>([
    { id: 'member', label: 'Member', sortable: true, sortValue: (m) => m.name },
    ...(narrow
      ? []
      : [
          {
            id: 'role',
            label: 'Role',
            width: '7rem',
            sortable: true,
            sortValue: (m: Member) => m.role
          }
        ]),
    {
      id: 'cpu',
      label: narrow ? 'Reserved' : 'CPU',
      width: narrow ? '6.25rem' : '13rem',
      sortable: true,
      sortValue: (m) => m.cpu
    },
    ...(narrow
      ? []
      : [
          {
            id: 'memory',
            label: 'Memory',
            width: '13rem',
            sortable: true,
            sortValue: (m: Member) => m.memory
          }
        ]),
    { id: 'edit', width: '3rem', align: 'end' }
  ]);
  const shownMembers = $derived(
    members.filter((m) =>
      `${m.name} ${m.email}`.toLowerCase().includes(memberQuery.trim().toLowerCase())
    )
  );

  const workloads = $derived(
    Object.entries(measured).map(([id, row]): Workload => {
      const [project, name] = id.split('/');
      const [cpuUsed, memoryUsed] = row.used[range];
      const peak = Math.max(cpuUsed / row.cpu, memoryUsed / row.memory);
      return {
        id,
        name,
        project,
        kind: 'deployment',
        cpu: row.cpu,
        cpuUsed,
        memory: row.memory,
        memoryUsed,
        verdict: peak >= 0.9 ? 'under' : peak < 0.2 ? 'over' : 'ok'
      };
    })
  );
  const count = $derived((v: Verdict) => workloads.filter((w) => w.verdict === v).length);
  const unused = $derived({
    cpu: total(workloads, (w) => w.cpu - w.cpuUsed),
    memory: total(workloads, (w) => w.memory - w.memoryUsed)
  });
  const checks = $derived(
    (['ok', 'under', 'over'] as const).map((id) => ({
      id,
      label: verdicts[id].label,
      value: String(count(id)),
      meta: count(id) || id === 'ok' ? verdicts[id] : statusMeta('neutral', verdicts[id].label)
    }))
  );
  const sizingTiles = $derived<Tile[]>([
    {
      label: 'Right-sized',
      value: String(count('ok')),
      detail: `of ${workloads.length} workloads`,
      ratio: count('ok') / workloads.length
    },
    {
      label: 'Under-provisioned',
      value: String(count('under')),
      detail: count('under')
        ? 'Near their limits, may be throttled or killed'
        : 'None near their limits',
      tone: count('under') ? 'error' : 'neutral'
    },
    { label: 'Unused CPU', ...split(cpu(unused.cpu)), detail: 'Reserved but not used' },
    { label: 'Unused memory', ...split(memory(unused.memory)), detail: 'Reserved but not used' }
  ]);
  const mostUnused = $derived((kind: 'cpu' | 'memory') =>
    workloads
      .map((w) => ({
        id: w.id,
        label: `${w.project} / ${w.name}`,
        value: kind === 'cpu' ? w.cpu - w.cpuUsed : w.memory - w.memoryUsed
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5)
  );
  const verdictOptions = $derived([
    { value: 'all', label: 'All' },
    ...[
      { value: 'under' as const, label: 'Under' },
      { value: 'over' as const, label: 'Over' },
      { value: 'ok' as const, label: 'Right-sized' }
    ].filter((option) => count(option.value) || verdict === option.value)
  ]);
  const workloadColumns = $derived<TableColumn<Workload>[]>([
    { id: 'name', label: 'Workload', sortable: true, sortValue: (w) => w.name },
    ...(narrow
      ? []
      : [
          {
            id: 'cpu',
            label: 'CPU used',
            width: 'minmax(8rem, 14rem)',
            sortable: true,
            sortValue: (w: Workload) => w.cpuUsed / w.cpu
          },
          {
            id: 'memory',
            label: 'Memory used',
            width: 'minmax(8rem, 14rem)',
            sortable: true,
            sortValue: (w: Workload) => w.memoryUsed / w.memory
          }
        ]),
    {
      id: 'verdict',
      label: 'Verdict',
      width: '11rem',
      sortable: true,
      sortValue: (w) => rank[w.verdict]
    }
  ]);
  const shownWorkloads = $derived(
    workloads.filter(
      (w) =>
        (verdict === 'all' || w.verdict === verdict) &&
        `${w.name} ${w.project}`.toLowerCase().includes(workloadQuery.trim().toLowerCase())
    )
  );

  const editingMember = $derived(members.find((m) => m.id === editingId));
  const modeOptions = $derived(
    editingMember
      ? [
          { value: 'default', label: 'Default' },
          { value: 'custom', label: 'Custom' },
          { value: 'unlimited', label: 'Unlimited' }
        ]
      : [
          { value: 'custom', label: 'Set a limit' },
          { value: 'unlimited', label: 'Unlimited' }
        ]
  );

  function edit(id: string | null) {
    const limits = id ? members.find((m) => m.id === id)!.limits : standard;
    const mode = (limit: Limit) => (typeof limit === 'number' ? 'custom' : limit);
    const amount = (limit: Limit) => (typeof limit === 'number' ? limit : '');
    editingId = id;
    modes = { cpu: mode(limits.cpu), memory: mode(limits.memory) };
    amounts = { cpu: amount(limits.cpu), memory: amount(limits.memory) };
    tried = false;
    editing = true;
  }
  const problem = (kind: 'cpu' | 'memory') =>
    tried && modes[kind] === 'custom' && !(Number(amounts[kind]) > 0)
      ? 'Enter a number above 0.'
      : null;

  function save() {
    tried = true;
    if (problem('cpu') || problem('memory')) return;
    const read = (kind: 'cpu' | 'memory') =>
      modes[kind] === 'custom' ? Number(amounts[kind]) : (modes[kind] as Limit);
    const next = { cpu: read('cpu'), memory: read('memory') };
    const id = editingId;
    const before = id ? members.find((m) => m.id === id)!.limits : standard;
    const apply = (limits: Limits) => {
      if (id) members = members.map((m) => (m.id === id ? { ...m, limits } : m));
      else standard = limits;
    };
    apply(next);
    editing = false;
    toasts.add({
      title: id ? 'Allowance updated' : 'Default allowance updated',
      color: 'success',
      action: { label: 'Undo', onClick: () => apply(before) }
    });
  }
</script>

{#snippet tiles(items: Tile[])}
  <div class={['grid gap-4', items.length > 2 ? 'grid-cols-2 @3xl:grid-cols-4' : 'grid-cols-2']}>
    {#each items as t (t.label)}
      <Widget>
        <Metric label={t.label} value={t.value} unit={t.unit} detail={t.detail} tone={t.tone}>
          {#snippet chart()}
            {#if t.ratio !== undefined}
              <Progress
                value={Math.min(100, t.ratio * 100)}
                size="sm"
                tone={t.tone ?? 'neutral'}
                label={t.label}
                labelHidden
              />
            {/if}
          {/snippet}
        </Metric>
      </Widget>
    {/each}
  </div>
{/snippet}

{#snippet used(amount: string, of: string, ratio: number, label: string)}
  <span class="flex w-full min-w-0 flex-col gap-1.5">
    <span class="truncate text-callout tabular-nums">
      <strong class="font-medium">{amount}</strong> <span class="text-muted">of {of}</span>
    </span>
    <Progress value={Math.min(100, ratio * 100)} size="sm" tone={tone(ratio)} {label} labelHidden />
  </span>
{/snippet}

{#snippet nothing()}
  <EmptyState
    title="Nothing is running yet"
    description="Deploy an app or a database to see the CPU and memory it reserves."
  >
    <Button variant="primary" icon={Plus} href="/screens/new-app">New app</Button>
  </EmptyState>
{/snippet}

{#snippet allowance(kind: 'cpu' | 'memory', label: string, unit: string, example: string)}
  <Field {label} for="allowance-{kind}" error={problem(kind)}>
    <div class="flex flex-col gap-2">
      <SegmentedControl
        label="{label} allowance"
        options={modeOptions}
        grow
        bind:value={modes[kind]}
      />
      {#if modes[kind] === 'custom'}
        <Input
          id="allowance-{kind}"
          label="{label} limit"
          type="number"
          min="0"
          placeholder={example}
          suffix={unit}
          bind:value={amounts[kind]}
        />
      {/if}
    </div>
  </Field>
{/snippet}

<Shell active="usage">
  <div
    class="mx-auto flex max-w-[100rem] flex-col gap-(--gap-group) p-6 [--section-r:var(--radius-card)]"
  >
    <Breadcrumbs crumbs={[{ label: 'Home', href: '/screens/your-apps' }, { label: 'Usage' }]} />

    <ResourceHeader title="Usage">
      {#snippet facts()}
        {#if view === 'loading'}
          <Skeleton width="18rem" height="1.125rem" />
        {:else if view === 'empty'}
          <span>0 projects</span>
          <span>{members.length} members</span>
        {:else if view === 'filled'}
          <span>{projects.length} projects</span>
          <span>{members.length} members</span>
          <span>{workloads.length} workloads measured</span>
        {/if}
      {/snippet}
    </ResourceHeader>

    {#if view === 'error'}
      <Alert tone="error" title="Usage did not load">
        <div class="flex flex-col gap-3">
          <p>The server took too long to answer. Try again in a minute.</p>
          <CommandSnippet
            prompt=""
            label="Failed request"
            command="GET /apiv1/organizations/ysws/quota 504"
            wrap
          />
        </div>
        {#snippet actions()}
          <Button size="sm" onclick={retry}>Try again</Button>
        {/snippet}
      </Alert>
    {:else}
      <div class="flex flex-wrap items-center justify-between gap-4">
        <Tabs label="Usage sections" {tabs} bind:value={tab} />
        {#if view !== 'empty' && (tab === 'organization' || tab === 'right-sizing')}
          <SegmentedControl
            label="Range"
            size="sm"
            shape="capsule"
            options={ranges}
            value={range}
            onchange={(value) => (range = value as Range)}
          />
        {/if}
      </div>

      <div
        class="@container flex flex-col gap-(--gap-group)"
        bind:clientWidth={width}
        aria-busy={view === 'loading'}
      >
        {#if view === 'loading'}
          <div class="grid grid-cols-2 gap-4 @3xl:grid-cols-4">
            {#each { length: tab === 'organization' || tab === 'right-sizing' ? 4 : 2 } as _, i (i)}
              <Widget>
                <div class="flex flex-col gap-2">
                  <Skeleton width="60%" height="1.125rem" />
                  <Skeleton width="45%" height="1.625rem" />
                  <Skeleton width="75%" height="1rem" />
                  <Skeleton height="0.25rem" />
                </div>
              </Widget>
            {/each}
          </div>
          <Card>
            <div class="flex flex-col gap-2">
              <Skeleton width="7rem" height="1.25rem" />
              {#each ['100%', '94%', '78%', '24%', '12%'] as size (size)}
                <Skeleton width={size} height="1.75rem" />
              {/each}
            </div>
          </Card>
        {:else if tab === 'members'}
          {@render tiles(memberTiles)}
          <Card title="Default allowance">
            <SettingsList>
              <ActionRow
                label="{standardText('cpu')} CPU · {standardText('memory')} memory"
                hint="Members without their own allowance get this"
              >
                <Button
                  size="sm"
                  icon={Pencil}
                  aria-label="Edit default allowance"
                  onclick={() => edit(null)}>Edit</Button
                >
              </ActionRow>
            </SettingsList>
          </Card>
          <Card title="Members">
            {#snippet actions()}
              <SearchField size="sm" placeholder="Search members" bind:value={memberQuery} />
            {/snippet}
            <Table
              label="Members"
              columnMin="0"
              inset={false}
              columns={memberColumns}
              rows={shownMembers}
              rowKey={(m) => m.id}
              bind:sort={memberSort}
              emptyText="Nobody matches “{memberQuery}”"
            >
              {#snippet cell(m, col)}
                {#if col.id === 'member'}
                  <span class="flex min-w-0 items-center gap-3 py-2.5">
                    <Avatar user={m} size={32} />
                    <span class="flex min-w-0 flex-col gap-0.5">
                      <span class="truncate font-medium">{m.name}</span>
                      <span class="truncate text-callout text-muted">
                        {narrow ? m.role : m.email}
                      </span>
                    </span>
                  </span>
                {:else if col.id === 'role'}
                  <span class="text-callout text-muted">{m.role}</span>
                {:else if col.id === 'edit'}
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={Pencil}
                    label="Edit {m.name}'s allowance"
                    onclick={() => edit(m.id)}
                  />
                {:else if narrow}
                  <span class="flex flex-col text-callout tabular-nums">
                    <strong class="font-medium">{cpu(m.cpu)}</strong>
                    <span class="text-muted">{memory(m.memory)}</span>
                  </span>
                {:else}
                  {@const kind = col.id as 'cpu' | 'memory'}
                  <span class="text-callout tabular-nums">
                    <strong class="font-medium">{formats[kind](m[kind])}</strong>
                    <span class="text-muted">of {limitText(m, kind)}</span>
                  </span>
                {/if}
              {/snippet}
            </Table>
          </Card>
        {:else if view === 'empty'}
          {@render nothing()}
        {:else if tab === 'organization'}
          {@render tiles(orgTiles)}
          <div class="grid items-start gap-4 @3xl:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]">
            <Card title="By project">
              {#snippet actions()}
                <SegmentedControl
                  label="Rank projects by"
                  size="sm"
                  shape="capsule"
                  options={metrics}
                  value={projectMetric}
                  onchange={(value) => (projectMetric = value as typeof projectMetric)}
                />
              {/snippet}
              <TopList
                label="Projects"
                items={projects.map((p) => ({ ...p, value: p[projectMetric] }))}
                format={formats[projectMetric]}
              />
            </Card>
            <Card title="Right-sizing">
              {#snippet actions()}
                <Button size="sm" variant="ghost" onclick={() => (tab = 'right-sizing')}>
                  Details
                </Button>
              {/snippet}
              <div class="flex flex-col gap-3">
                <CheckList label="Workload verdicts" items={checks} />
                <p class="text-callout text-muted">
                  {cpu(unused.cpu)} and {memory(unused.memory)} reserved but unused at the 95th percentile
                  over {range}.
                </p>
              </div>
            </Card>
          </div>
        {:else if tab === 'yours'}
          {@render tiles(mineTiles)}
          <Card title="By workload">
            {#snippet actions()}
              <SegmentedControl
                label="Rank workloads by"
                size="sm"
                shape="capsule"
                options={metrics.slice(0, 2)}
                value={mineMetric}
                onchange={(value) => (mineMetric = value as typeof mineMetric)}
              />
            {/snippet}
            <TopList
              label="Your workloads"
              items={mine.map((m) => ({ ...m, value: m[mineMetric] }))}
              format={formats[mineMetric]}
            />
          </Card>
        {:else}
          {@render tiles(sizingTiles)}
          <div class="grid gap-4 @3xl:grid-cols-2">
            <Card title="Most unused CPU">
              <TopList label="Unused CPU" items={mostUnused('cpu')} format={cpu} />
            </Card>
            <Card title="Most unused memory">
              <TopList label="Unused memory" items={mostUnused('memory')} format={memory} />
            </Card>
          </div>
          <Card title="Workloads">
            {#snippet actions()}
              {#if !narrow}
                <SegmentedControl
                  label="Verdict"
                  size="sm"
                  shape="capsule"
                  options={verdictOptions}
                  value={verdict}
                  onchange={(value) => (verdict = value as typeof verdict)}
                />
              {/if}
              <SearchField size="sm" placeholder="Search workloads" bind:value={workloadQuery} />
            {/snippet}
            <div class="flex flex-col gap-3">
              {#if narrow}
                <SegmentedControl
                  label="Verdict"
                  size="sm"
                  shape="capsule"
                  options={verdictOptions}
                  value={verdict}
                  onchange={(value) => (verdict = value as typeof verdict)}
                />
              {/if}
              <Table
                label="Workloads"
                columnMin="0"
                inset={false}
                columns={workloadColumns}
                rows={shownWorkloads}
                rowKey={(w) => w.id}
                bind:sort={workloadSort}
                emptyText="Nothing matches"
              >
                {#snippet cell(w, col)}
                  {#if col.id === 'name'}
                    <span class="flex min-w-0 flex-col gap-0.5 py-2.5">
                      <span class="truncate font-medium">{w.name}</span>
                      <span class="truncate text-callout text-muted">
                        {narrow
                          ? `${w.project} · ${memory(w.memoryUsed)} of ${memory(w.memory)}`
                          : `${w.project} · ${w.kind}`}
                      </span>
                    </span>
                  {:else if col.id === 'cpu'}
                    {@render used(cpu(w.cpuUsed), cpu(w.cpu), w.cpuUsed / w.cpu, 'CPU used')}
                  {:else if col.id === 'memory'}
                    {@render used(
                      memory(w.memoryUsed),
                      memory(w.memory),
                      w.memoryUsed / w.memory,
                      'Memory used'
                    )}
                  {:else}
                    <StatusBadge meta={verdicts[w.verdict]} />
                  {/if}
                {/snippet}
              </Table>
            </div>
          </Card>
        {/if}
      </div>
    {/if}
  </div>

  <Dialog bind:open={editing} size="sm" labelledby="allowance-title">
    <div class="flex flex-col gap-4">
      <DialogIntro
        id="allowance-title"
        tone="accent"
        title={editingMember ? `${editingMember.name}'s allowance` : 'Default allowance'}
      >
        {#snippet media()}
          <ToneTile tone="accent" size={44}><Gauge size={20} /></ToneTile>
        {/snippet}
      </DialogIntro>
      {@render allowance('cpu', 'CPU', 'millicores', '1000')}
      {@render allowance('memory', 'Memory', 'MiB', '1024')}
    </div>
    {#snippet footer()}
      <Button variant="ghost" onclick={() => (editing = false)}>Cancel</Button>
      <Button variant="primary" onclick={save}>Save</Button>
    {/snippet}
  </Dialog>
</Shell>
