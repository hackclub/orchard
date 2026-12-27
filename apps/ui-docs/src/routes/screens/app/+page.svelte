<script lang="ts">
  import {
    Badge,
    Button,
    IconButton,
    Input,
    Progress,
    StatusBadge,
    StatusDot,
    Tabs,
    resourceStatus,
    toasts
  } from '@orchardlabs/ui';
  import {
    Box,
    ChevronRight,
    GitBranch,
    Globe,
    Minus,
    Play,
    Plus,
    RefreshCw,
    ScrollText,
    Search
  } from 'lucide-svelte';
  import Widget from '$lib/orchard/Widget.svelte';
  import Screen from '$lib/orchard/Screen.svelte';

  const lines = [
    ['12:54:02.503', 'info', 'GET / 200 4ms'],
    ['12:54:05.362', 'info', 'GET /healthz 200 28ms'],
    ['12:54:08.081', 'info', 'GET /api/leaderboard?limit=50 200 43ms'],
    ['12:54:10.666', 'info', 'POST /api/auth/session 200 48ms'],
    ['12:54:13.041', 'info', 'GET /api/leaderboard?limit=50 200 40ms'],
    ['12:54:15.804', 'info', 'GET /favicon.ico 200 58ms'],
    ['12:54:17.926', 'info', 'GET /healthz 200 32ms'],
    ['12:54:22.640', 'info', 'GET /api/projects 200 13ms'],
    ['12:54:27.572', 'info', 'GET / 200 9ms'],
    ['12:54:32.927', 'info', 'GET /healthz 200 32ms'],
    ['12:54:35.873', 'error', 'PATCH /api/me 500 1254ms, slug is already taken'],
    ['12:54:37.713', 'info', 'GET /api/projects/42 200 18ms'],
    ['12:54:40.432', 'info', 'GET /healthz 200 33ms']
  ];
  const names = ['36e8d', '47084', 'a82f8', '1bc01'];
  const usage = [
    { label: 'CPU', value: '123m', of: '6% of 2 cores', share: 6 },
    { label: 'Memory', value: '1.9 GB', of: '48% of 4 GB', share: 48 }
  ];

  let tab = $state('logs');
  let query = $state('');
  let replicas = $state(2);
  let busy = $state(false);

  const shown = $derived(
    lines.filter((line) => line.join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  );
  const status = $derived(busy ? resourceStatus('running', 'building') : resourceStatus('running'));

  function redeploy() {
    busy = true;
    setTimeout(() => {
      busy = false;
      toasts.add({ title: 'terra-client is live', color: 'success' });
    }, 2400);
  }
</script>

{#snippet logs()}
  <section class="logs" aria-label="Logs">
    <div class="p-3">
      <Input bind:value={query} icon={Search} placeholder="error" label="Filter logs" />
    </div>
    <div class="lines">
      {#each shown as [time, level, text] (time)}
        <p class="line" data-level={level}>
          <span class="text-muted">{time}</span><span>{level}</span><span>{text}</span>
        </p>
      {:else}
        <p class="px-3 text-callout text-muted">No lines match “{query.trim()}”.</p>
      {/each}
    </div>
  </section>
{/snippet}

{#snippet pods()}
  <Widget title="Pods">
    {#snippet meta()}
      <span class="flex items-center gap-1">
        <IconButton
          size="sm"
          icon={Minus}
          label="Remove a replica"
          disabled={replicas === 1}
          onclick={() => replicas--}
        />
        <span class="w-16 text-center text-callout text-fg tabular-nums">
          {replicas} replica{replicas === 1 ? '' : 's'}
        </span>
        <IconButton
          size="sm"
          icon={Plus}
          label="Add a replica"
          disabled={replicas === names.length}
          onclick={() => replicas++}
        />
      </span>
    {/snippet}
    <ul class="grid gap-2">
      {#each names.slice(0, replicas) as name, i (name)}
        <li class="pod">
          <StatusDot meta={resourceStatus('running')} size={8} />
          <span class="flex-1 font-medium text-fg">{name}</span>
          <span class="text-callout text-muted tabular-nums"
            >{64 - i * 5}m · {1024 - i * 81} MB</span
          >
        </li>
      {/each}
    </ul>
  </Widget>
{/snippet}

<Screen page="terra-client">
  <nav aria-label="Breadcrumb" class="flex items-center gap-2 text-body text-muted">
    <a href="/screens/your-apps" class="crumb">Home</a>
    <ChevronRight size={14} aria-hidden="true" />
    <a href="/screens/project" class="crumb">terra</a>
    <ChevronRight size={14} aria-hidden="true" />
    <span class="font-medium text-fg" aria-current="page">terra-client</span>
  </nav>

  <header class="header">
    <div class="flex flex-wrap items-center gap-3">
      <h1 class="text-title-1 text-fg">terra-client</h1>
      <StatusBadge meta={status} />
      <Badge>Production</Badge>
      <div class="ml-auto flex gap-2">
        <Button icon={Play} disabled={busy} onclick={redeploy}>Restart</Button>
        <Button variant="primary" icon={RefreshCw} loading={busy} onclick={redeploy}
          >Redeploy</Button
        >
      </div>
    </div>
    <div class="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-body text-muted">
      <span class="flex items-center gap-2 font-medium text-fg">
        <Globe size={14} class="text-muted" aria-hidden="true" />terra.hackclub.com
      </span>
      <span class="flex items-center gap-2"><GitBranch size={14} aria-hidden="true" />main</span>
      <span>Deployed 36m ago</span>
    </div>
  </header>

  <div class="min-w-0">
    <Tabs
      label="App"
      bind:value={tab}
      tabs={[
        { id: 'logs', label: 'Logs', icon: ScrollText },
        { id: 'pods', label: 'Pods', icon: Box, count: replicas }
      ]}
    />
  </div>

  <div class="columns">
    {#if tab === 'logs'}{@render logs()}{:else}{@render pods()}{/if}
    <div class="grid min-w-0 content-start gap-4">
      {#if tab === 'logs'}{@render pods()}{/if}
      <Widget title="Usage">
        {#each usage as row, i (row.label)}
          <div class="grid gap-2 {i ? 'border-t border-edge pt-3' : ''}">
            <p class="flex items-baseline gap-3">
              <span class="w-16 text-callout text-muted">{row.label}</span>
              <span class="text-title-3 text-fg tabular-nums">{row.value}</span>
              <span class="text-callout text-muted">{row.of}</span>
            </p>
            <Progress label="{row.label} used" value={row.share} labelHidden tone="neutral" />
          </div>
        {/each}
      </Widget>
    </div>
  </div>
</Screen>

<style>
  .header,
  .logs {
    min-width: 0;
    border-radius: calc(var(--radius-widget) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .header {
    padding: 1.25rem 1.5rem;
  }
  .crumb {
    color: inherit;
    text-decoration: none;
  }
  .crumb:hover {
    color: var(--text-default);
  }
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: start;
    gap: 1rem;
  }
  @container (width >= 66rem) {
    .columns {
      grid-template-columns: minmax(0, 1fr) 22rem;
    }
  }
  .logs {
    background: var(--console-bg);
  }
  .lines {
    padding-bottom: 0.75rem;
    font-family: var(--font-mono);
    font-size: var(--text-caption);
    line-height: 1.25rem;
  }
  .line {
    display: grid;
    grid-template-columns: 6rem 2.75rem minmax(0, 1fr);
    gap: 0.5rem;
    padding: 0 1rem;
    overflow-wrap: anywhere;
  }
  .line[data-level='error'] {
    background: var(--status-error-bg);
    color: var(--status-error);
  }
  .pod {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.25rem;
    padding: 0 0.75rem;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    box-shadow: inset 0 0 0 1px var(--border-default);
    font-size: var(--text-body);
  }
</style>
