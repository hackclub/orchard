<script lang="ts">
  import {
    Button,
    Dropdown,
    EmptyState,
    Input,
    StatusDot,
    Tabs,
    resourceStatus
  } from '@orchardlabs/ui';
  import { ChevronRight, Search } from 'lucide-svelte';
  import Activity from '$lib/orchard/Activity.svelte';
  import Tile from '$lib/orchard/Tile.svelte';
  import Screen from '$lib/orchard/Screen.svelte';

  const resources = [
    {
      name: 'worker',
      detail: 'worker-terra.orchard.my · main',
      kind: 'app',
      status: 'crashing',
      when: '12m ago'
    },
    {
      name: 'terra-client',
      detail: 'terra.hackclub.com · main',
      kind: 'app',
      status: 'running',
      when: '5h ago'
    },
    {
      name: 'game-server',
      detail: 'ghcr.io/hackclub/terra:1.8.2',
      kind: 'app',
      status: 'running',
      when: '2h ago'
    },
    {
      name: 'terra-docs',
      detail: 'docs.terra.hackclub.com · main',
      kind: 'app',
      status: 'running',
      when: '20h ago'
    },
    {
      name: 'leaderboard',
      detail: 'Postgres 17',
      kind: 'database',
      status: 'running',
      when: 'Aug 28'
    },
    { name: 'sessions', detail: 'Postgres 17', kind: 'database', status: 'running', when: 'Aug 28' }
  ] as const;
  const tabs = [
    { id: 'overview', label: 'Overview', count: resources.length },
    { id: 'apps', label: 'Apps', count: 4 },
    { id: 'databases', label: 'Databases', count: 2 }
  ];

  let tab = $state('overview');
  let query = $state('');
  let environment = $state('production');

  const shown = $derived(
    resources.filter(
      ({ name, kind }) =>
        name.includes(query.trim().toLowerCase()) &&
        (tab === 'overview' || (tab === 'apps' ? kind === 'app' : kind === 'database'))
    )
  );
</script>

<Screen page="terra">
  <header class="hero">
    <p class="text-callout">Hack Club</p>
    <h1 class="mt-3 text-display">terra</h1>
    <p class="text-body">Arcade leaderboard and game servers</p>
    <p class="mt-3 flex items-center gap-2 text-body">
      <StatusDot meta={resourceStatus('crashing')} size={8} /> worker is crashing
    </p>
    <div class="mt-4 flex gap-2">
      <Button variant="media" iconRight={ChevronRight} href="/screens/app">Open terra-client</Button
      >
    </div>
  </header>

  <div class="flex flex-wrap items-center gap-3">
    <div class="mr-auto min-w-0"><Tabs label="Project" {tabs} bind:value={tab} /></div>
    <div class="flex-[1_1_9rem] sm:w-44 sm:flex-none">
      <Input bind:value={query} icon={Search} placeholder="worker" label="Search project" />
    </div>
    <div class="w-36">
      <Dropdown
        bind:value={environment}
        ariaLabel="Environment"
        options={[
          { value: 'production', label: 'Production' },
          { value: 'staging', label: 'Staging' }
        ]}
      />
    </div>
  </div>

  <div class="columns">
    <ul class="rows">
      {#each shown as resource (resource.name)}
        {@const status = resourceStatus(resource.status)}
        <li class="row">
          <Tile kind={resource.kind} {status} />
          <div class="min-w-0 flex-1">
            <p class="flex items-center gap-2 text-body">
              <a href="/screens/app" class="truncate font-medium text-fg">{resource.name}</a>
              {#if resource.status !== 'running'}
                <span class="text-caption font-medium text-error">{status.label}</span>
              {/if}
            </p>
            <p class="truncate text-callout text-muted">{resource.detail}</p>
          </div>
          <span class="shrink-0 text-callout text-muted tabular-nums">{resource.when}</span>
        </li>
      {:else}
        <li class="p-6">
          <EmptyState title="Nothing matches “{query.trim()}”" description="Try another name.">
            <Button onclick={() => (query = '')}>Clear search</Button>
          </EmptyState>
        </li>
      {/each}
    </ul>
    <aside class="grid min-w-0 content-start gap-4" aria-label="Activity"><Activity /></aside>
  </div>
</Screen>

<style>
  .hero {
    padding: 1.5rem 1.75rem;
    border-radius: calc(var(--radius-widget) * var(--corner-scale));
    corner-shape: var(--corner);
    background:
      linear-gradient(90deg, oklch(0 0 0 / 0.5), oklch(0 0 0 / 0.12)),
      radial-gradient(60% 120% at 62% 0%, oklch(0.72 0.13 62), transparent),
      radial-gradient(50% 110% at 100% 55%, oklch(0.55 0.18 20), transparent),
      radial-gradient(60% 100% at 30% 100%, oklch(0.42 0.1 30), transparent), oklch(0.4 0.07 40);
    box-shadow: var(--shadow-raised);
    color: var(--on-media);
  }
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: start;
    gap: 1.5rem;
  }
  @container (width >= 66rem) {
    .columns {
      grid-template-columns: minmax(0, 1fr) 18rem;
    }
  }
  .rows {
    min-width: 0;
    overflow: clip;
    border-radius: calc(var(--radius-widget) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .row {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.625rem 1rem;
  }
  .row:not(:first-child) {
    box-shadow: inset 0 1px 0 var(--border-default);
  }
  .row:hover {
    background: var(--bg-hover);
  }
  .row a {
    text-decoration: none;
  }
  .row a::after {
    position: absolute;
    inset: 0;
    content: '';
  }
  .row a:focus-visible {
    outline: none;
  }
  .row a:focus-visible::after {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: -2px;
  }
</style>
