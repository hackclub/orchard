<script lang="ts">
  import { onDestroy } from 'svelte';
  import {
    Alert,
    AppIcon,
    Button,
    Card,
    CommandSnippet,
    EmptyState,
    ItemCard,
    ItemGroup,
    ItemLine,
    LiquidNewButton,
    MenuItem,
    NeedsAttention,
    Page,
    RecentBuilds,
    RelativeTime,
    SearchField,
    SegmentedControl,
    Skeleton,
    resourceStatus,
    statusMeta,
    toasts,
    type NewMenuItem,
    type RecentBuild
  } from '@orchardlabs/ui';
  import {
    ArrowRight,
    Box,
    Database,
    ExternalLink,
    FolderPlus,
    Github,
    LayoutGrid,
    List,
    Plus,
    RotateCw,
    Sprout,
    Timer
  } from 'lucide-svelte';
  import Shell from '../Shell.svelte';

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  type Item = {
    id: string;
    name: string;
    kind: 'app' | 'database';
    status: string;
    detail?: string;
    host?: string;
    at: number;
  };
  type Project = {
    name: string;
    owner: string;
    image?: string;
    background?: string;
    at: number;
    items: Item[];
  };

  const now = Date.now();
  const ago = (minutes: number) => now - minutes * 60_000 - 10_000;
  const DAY = 1440;

  const app = (id: string, name: string, minutes: number, host?: string, status = 'running') => ({
    id,
    name,
    kind: 'app' as const,
    status,
    host,
    detail: host ?? 'main',
    at: ago(minutes)
  });
  const database = (id: string, name: string, minutes: number, detail = 'app · cnpg') => ({
    id,
    name,
    kind: 'database' as const,
    status: 'ready',
    detail,
    at: ago(minutes)
  });

  const seed = (): Project[] => [
    {
      name: 'hackclub-site',
      owner: 'kai',
      image: '/screens/hackclub-site.webp',
      at: ago(1),
      items: [
        app('site-api', 'api', 1, 'api.hackclub-site.orchard.my'),
        app('site-web', 'web', 4, 'something.hackclub.com'),
        { ...database('site-preview', 'postgres-preview', 1), status: 'restoring' },
        database('site-postgres', 'postgres', DAY + 30)
      ]
    },
    {
      name: 'terra',
      owner: 'olive',
      image: '/screens/terra.webp',
      background: '/screens/terra-band.webp',
      at: ago(13),
      items: [
        app('terra-worker', 'worker', 13, 'worker-arcade-leaderboard.orchard.my', 'crashing'),
        app('terra-client', 'terra-client', 300, 'terra.hackclub.com'),
        app('terra-game', 'game-server', 120),
        app('terra-nephthys', 'terra-nephthys', 1200, 'nephthys.hackclub.com'),
        database('terra-leaderboard', 'leaderboard', 40 * DAY),
        database('terra-nephthys-db', 'terra-nephthys-db', 40 * DAY)
      ]
    },
    {
      name: 'flavortown',
      owner: 'maxw',
      image: '/screens/flavortown.webp',
      at: ago(1),
      items: [
        app('flavor-web', 'web', 1, 'flavortown.hackclub.com'),
        app('flavor-api', 'api', 48, 'api.flavortown.hackclub.com'),
        app('flavor-ship', 'shipwright', 89, 'shipwright.flavortown.hackclub.com'),
        database('flavor-postgres', 'postgres', 2 * DAY),
        database('flavor-redis', 'redis', 2 * DAY, 'redis'),
        database('flavor-analytics', 'analytics', 3 * DAY),
        database('flavor-sessions', 'sessions', 3 * DAY, 'redis'),
        database('flavor-votes', 'votes', 5 * DAY)
      ]
    },
    {
      name: 'Mercury',
      owner: 'dld',
      at: ago(27),
      items: [
        app('mercury-site', 'site', 27, 'mercury.hackclub.com'),
        app('mercury-mailer', 'mailer', 123),
        database('mercury-postgres', 'postgres', 9 * DAY)
      ]
    },
    {
      name: 'slack-bots',
      owner: 'alfd',
      at: ago(6 * DAY),
      items: [app('bots-orpheus', 'orpheus-bot', 6 * DAY)]
    }
  ];

  const builds: (RecentBuild & { project: string })[] = [
    {
      id: 'b1',
      title: 'api',
      context: 'hackclub-site',
      project: 'hackclub-site',
      image: '/screens/hackclub-site.webp',
      message: 'Bump prisma to 6.4',
      branch: 'main',
      status: statusMeta('success', 'Succeeded'),
      at: ago(1),
      duration: '58s',
      href: '/screens/app'
    },
    {
      id: 'b2',
      title: 'shipwright',
      context: 'flavortown',
      project: 'flavortown',
      image: '/screens/flavortown.webp',
      message: 'Fix navbar overflow on mobile',
      branch: 'main',
      status: statusMeta('success', 'Succeeded'),
      at: ago(4),
      href: '/screens/app'
    },
    {
      id: 'b3',
      title: 'orpheus-bot',
      context: 'slack-bots',
      project: 'slack-bots',
      message: 'Add sponsor logos',
      branch: 'main',
      status: statusMeta('success', 'Succeeded'),
      at: ago(15),
      href: '/screens/app'
    },
    {
      id: 'b4',
      title: 'worker',
      context: 'terra',
      project: 'terra',
      image: '/screens/terra.webp',
      message: 'Retry Slack posts on 429',
      branch: 'main',
      status: statusMeta('success', 'Succeeded'),
      at: ago(15),
      href: '/screens/app'
    }
  ];

  const newItems: NewMenuItem[] = [
    { id: 'github', label: 'GitHub repo', description: 'Deploy from your code', icon: Github },
    { id: 'app', label: 'App', description: 'From an image or a template', icon: Box },
    { id: 'database', label: 'Database', description: 'Postgres, Redis and more', icon: Database },
    { id: 'job', label: 'Job', description: 'Runs on a schedule', icon: Timer },
    { id: 'project', label: 'Project', description: 'A group for related apps', icon: FolderPlus }
  ];

  const start = () => (view === 'empty' ? [] : seed());

  let projects = $state(start());
  let layout = $state('cards');
  let query = $state('');
  let expanded = $state<Record<string, boolean>>({ 'hackclub-site': true });
  let folded = $state<Record<string, boolean>>({});
  const timers: ReturnType<typeof setTimeout>[] = [];

  onDestroy(() => timers.forEach(clearTimeout));

  const lines = $derived(layout === 'lines');
  const wanted = $derived(query.trim().toLowerCase());
  const has = (text?: string) => !!text && text.toLowerCase().includes(wanted);
  const shown = $derived(
    projects
      .map((project) => ({
        ...project,
        items: has(project.name)
          ? project.items
          : project.items.filter((item) => has(item.name) || has(item.host))
      }))
      .filter((project) => project.items.length)
  );
  const failing = $derived(
    projects.flatMap(({ items }) =>
      items
        .filter(({ status }) => resourceStatus(status).kind === 'error')
        .map((item) => ({
          id: item.id,
          title: item.name,
          reason: resourceStatus(item.status).label,
          href: '/screens/app',
          icon: Box
        }))
    )
  );

  const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;

  function age(at: number) {
    const minutes = Math.round((now - at) / 60_000);
    if (minutes < 60) return `${minutes}m ago`;
    if (minutes < DAY) return `${Math.round(minutes / 60)}h ago`;
    return `${Math.round(minutes / DAY)}d ago`;
  }

  function details(project: Project) {
    const apps = project.items.filter(({ kind }) => kind === 'app').length;
    const databases = project.items.length - apps;
    return [
      project.owner,
      ...(apps ? [plural(apps, 'app')] : []),
      ...(databases ? [plural(databases, 'database')] : []),
      age(project.at)
    ];
  }

  function summary(items: Item[]) {
    const kinds = items.map(({ status }) => resourceStatus(status).kind);
    const failed = kinds.filter((kind) => kind === 'error').length;
    const busy = kinds.filter((kind) => kind === 'progress').length;
    if (failed) return statusMeta('error', `${failed} failing`);
    if (busy) return statusMeta('progress', `${busy} building`, true);
    if (kinds.every((kind) => kind === 'neutral')) return statusMeta('neutral', 'Stopped');
    return statusMeta('success', 'All running');
  }

  function setStatus(id: string, status: string) {
    const item = projects.flatMap(({ items }) => items).find((entry) => entry.id === id);
    if (item) item.status = status;
  }

  function restart(item: Item) {
    setStatus(item.id, 'restarting');
    toasts.add({ title: `Restarting ${item.name}`, color: 'success' });
    timers.push(setTimeout(() => setStatus(item.id, 'running'), 2500));
  }

  async function copyUrl(host: string) {
    try {
      await navigator.clipboard.writeText(`https://${host}`);
      toasts.add({ title: 'URL copied', color: 'success' });
    } catch {
      toasts.add({ title: 'URL not copied', description: `https://${host}`, color: 'error' });
    }
  }
</script>

{#snippet mark(build: RecentBuild, size: 'sm' | 'md')}
  <AppIcon name={build.context ?? build.title} kind="project" icon={build.image} {size} />
{/snippet}

{#snippet side()}
  <div class="flex flex-col gap-4">
    {#if view === 'loading'}
      {#each [1, 4] as rows (rows)}
        <Card>
          <div class="flex flex-col gap-4">
            <Skeleton width="7rem" height="0.875rem" />
            {#each Array(rows) as _, row (row)}
              <div class="flex items-center gap-3">
                <Skeleton width="2rem" height="2rem" />
                <Skeleton width="60%" height="0.75rem" />
              </div>
            {/each}
          </div>
        </Card>
      {/each}
    {:else}
      {#if failing.length}<NeedsAttention items={failing} />{/if}
      <RecentBuilds {builds} meta="Today" {mark} />
    {/if}
  </div>
{/snippet}

{#snippet item(entry: Item)}
  {@const isApp = entry.kind === 'app'}
  {@const href = isApp ? '/screens/app' : '/screens/database'}
  {#snippet meta()}<RelativeTime date={entry.at} />{/snippet}
  {#snippet menu()}
    <MenuItem href="/screens/app">View deploys</MenuItem>
    {#if entry.host}
      <MenuItem onclick={() => copyUrl(entry.host ?? '')}>Copy URL</MenuItem>
    {/if}
  {/snippet}
  {#if lines}
    <ItemLine
      name={entry.name}
      icon={isApp ? Box : Database}
      status={resourceStatus(entry.status)}
      detail={entry.detail}
      {href}
      {meta}
    />
  {:else}
    <ItemCard
      name={entry.name}
      icon={isApp ? Box : Database}
      image={isApp ? undefined : '/screens/postgres.svg'}
      status={resourceStatus(entry.status)}
      detail={entry.detail}
      {href}
      {meta}
      actions={isApp
        ? [
            ...(entry.host
              ? [{ label: 'Visit', icon: ExternalLink, href: `https://${entry.host}` }]
              : []),
            { label: 'Restart', icon: RotateCw, onclick: () => restart(entry) }
          ]
        : undefined}
      menu={isApp ? menu : undefined}
    />
  {/if}
{/snippet}

<Shell active="apps">
  <Page
    title="Your apps"
    width="wide"
    aside={view === 'filled' || view === 'loading' ? side : undefined}
  >
    {#snippet tools()}
      <SegmentedControl
        label="Project density"
        size="sm"
        iconOnly
        bind:value={layout}
        options={[
          { value: 'cards', label: 'Cards', icon: LayoutGrid },
          { value: 'lines', label: 'List', icon: List }
        ]}
      />
    {/snippet}
    {#snippet actions()}
      <SearchField placeholder="Search apps" shortcut="/" bind:value={query} />
      <LiquidNewButton items={newItems} onSelect={() => location.assign('/screens/new-app')} />
    {/snippet}

    {#if view === 'loading'}
      <div class="flex flex-col gap-6" role="status" aria-label="Loading your apps">
        {#each [60, 52, 68, 48, 40] as width (width)}
          <Card>
            <div class="flex h-12 items-center gap-3">
              <Skeleton width="2.75rem" height="2.75rem" />
              <div class="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton width="8rem" height="0.875rem" />
                <Skeleton width="{width}%" height="0.75rem" />
              </div>
              <Skeleton width="5rem" height="0.75rem" />
            </div>
          </Card>
        {/each}
      </div>
    {:else if view === 'error'}
      <Alert tone="error" title="Your apps did not load">
        Check your connection, then try again. Apps that are running are not affected.
        <div class="mt-3">
          <CommandSnippet
            prompt=""
            label="Copy request"
            command="GET /apiv1/organizations/ysws/overview 503"
          />
        </div>
        {#snippet actions()}
          <Button size="sm" onclick={() => retry?.()}>Try again</Button>
        {/snippet}
      </Alert>
    {:else if !projects.length}
      <EmptyState
        title="Nothing deployed yet"
        description="Deploy a repo, an image or a database to get started."
      >
        {#snippet icon()}<Sprout size={22} />{/snippet}
        <Button variant="primary" href="/screens/new-app">Deploy an app</Button>
      </EmptyState>
    {:else if !shown.length}
      <EmptyState
        title="No apps match “{query.trim()}”"
        description="Try a project, app or domain name."
      >
        <Button onclick={() => (query = '')}>Clear search</Button>
      </EmptyState>
    {:else}
      <div class={['flex flex-col', lines ? 'gap-1.5' : 'gap-6']}>
        {#each shown as project (project.name)}
          {#snippet leading()}
            <AppIcon
              name={project.name}
              kind="project"
              icon={project.image}
              size={lines ? 'sm' : 'lg'}
            />
          {/snippet}
          <ItemGroup
            name={project.name}
            icon={Sprout}
            {leading}
            background={project.background}
            details={details(project)}
            status={summary(project.items)}
            layout={lines ? 'lines' : 'dense'}
            size={lines ? 'sm' : 'md'}
            bind:expanded={
              () => (wanted ? !folded[project.name] : !!expanded[project.name]),
              (open) => {
                if (wanted) folded[project.name] = !open;
                else expanded[project.name] = open;
              }
            }
            actions={[
              { label: `New in ${project.name}`, icon: Plus, href: '/screens/new-app' },
              { label: `Open ${project.name}`, icon: ArrowRight, href: '/screens/project' }
            ]}
          >
            {#each project.items as entry (entry.id)}{@render item(entry)}{/each}
          </ItemGroup>
        {/each}
      </div>
    {/if}
  </Page>
</Shell>
