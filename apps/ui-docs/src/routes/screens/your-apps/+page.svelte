<script lang="ts">
  import {
    Button,
    EmptyState,
    Input,
    SegmentedControl,
    StatusDot,
    resourceStatus
  } from '@orchardlabs/ui';
  import { ChevronRight, LayoutGrid, List, Search } from 'lucide-svelte';
  import Activity from '$lib/orchard/Activity.svelte';
  import Identicon from '$lib/orchard/Identicon.svelte';
  import Tile from '$lib/orchard/Tile.svelte';
  import Screen from '$lib/orchard/Screen.svelte';

  type Resource = {
    name: string;
    detail: string;
    kind: 'app' | 'database';
    status: string;
    when: string;
  };
  type Project = { name: string; owner: string; when: string; resources: Resource[] };

  const app = (name: string, detail: string, status: string, when: string): Resource => ({
    name,
    detail,
    kind: 'app',
    status,
    when
  });
  const database = (name: string, status: string, when: string): Resource => ({
    name,
    detail: 'Postgres 17',
    kind: 'database',
    status,
    when
  });

  const projects: Project[] = [
    {
      name: 'hackclub-site',
      owner: 'kai',
      when: '1m ago',
      resources: [
        app('api', 'api.hackclub.com', 'running', '1m ago'),
        app('web', 'hackclub.com', 'building', '5m ago'),
        database('postgres', 'running', '1d ago'),
        database('postgres-preview', 'running', '2d ago')
      ]
    },
    {
      name: 'terra',
      owner: 'olive',
      when: '12m ago',
      resources: [
        app('worker', 'worker-terra.orchard.my', 'crashing', '12m ago'),
        app('terra-client', 'terra.hackclub.com', 'running', '5h ago'),
        app('game-server', 'ghcr.io/hackclub/terra:1.8.2', 'running', '2h ago'),
        database('leaderboard', 'running', 'Aug 28')
      ]
    },
    {
      name: 'flavortown',
      owner: 'maxw',
      when: '28m ago',
      resources: [
        app('shipwright', 'flavortown.hackclub.com', 'running', '28m ago'),
        database('votes', 'running', 'Jul 6')
      ]
    },
    {
      name: 'slack-bots',
      owner: 'dld',
      when: '6d ago',
      resources: [app('orpheus-bot', 'main', 'running', '6d ago')]
    }
  ];

  let layout = $state('grid');
  let query = $state('');
  let opened = $state<string[]>(['hackclub-site']);

  const search = $derived(query.trim().toLowerCase());
  const shown = $derived(
    projects
      .map((project) => ({
        ...project,
        resources: project.name.includes(search)
          ? project.resources
          : project.resources.filter(({ name }) => name.includes(search))
      }))
      .filter(({ resources }) => resources.length)
  );

  const count = (project: Project, kind: Resource['kind'], word: string) => {
    const total = project.resources.filter((resource) => resource.kind === kind).length;
    return total ? `${total} ${word}${total === 1 ? '' : 's'}` : '';
  };
  const about = (project: Project) =>
    [project.owner, count(project, 'app', 'app'), count(project, 'database', 'database')]
      .filter(Boolean)
      .join(' · ');

  function health({ resources }: Project) {
    const failing = resources.filter(({ status }) => status === 'crashing').length;
    if (failing) return { meta: resourceStatus('crashing'), text: `${failing} failing` };
    const building = resources.filter(({ status }) => status === 'building').length;
    if (building) return { meta: resourceStatus('building'), text: `${building} building` };
    return { meta: resourceStatus('running'), text: 'All running' };
  }

  function toggle(name: string) {
    opened = opened.includes(name) ? opened.filter((other) => other !== name) : [...opened, name];
  }
</script>

<Screen page="Your apps">
  <div class="flex flex-wrap items-center gap-3">
    <h1 class="mr-auto text-display text-fg">Your apps</h1>
    <SegmentedControl
      label="Layout"
      iconOnly
      value={layout}
      onchange={(value) => (layout = value)}
      options={[
        { value: 'grid', label: 'Grid', icon: LayoutGrid },
        { value: 'list', label: 'List', icon: List }
      ]}
    />
    <div class="flex-[1_1_11rem] sm:w-52 sm:flex-none">
      <Input bind:value={query} icon={Search} placeholder="hackclub-site" label="Search apps" />
    </div>
    <Button variant="primary" iconRight={ChevronRight} href="/screens/project">Open terra</Button>
  </div>

  <div class="columns">
    <div class="grid min-w-0 content-start gap-4">
      {#each shown as project (project.name)}
        {@const open = !!search || opened.includes(project.name)}
        {@const state = health(project)}
        <section class="project" aria-label={project.name}>
          <button
            type="button"
            class="head"
            aria-expanded={open}
            onclick={() => toggle(project.name)}
          >
            <span class="chevron" data-open={open || undefined}>
              <ChevronRight size={16} aria-hidden="true" />
            </span>
            <Identicon name={project.name} />
            <span class="grid min-w-0 flex-1 text-left">
              <span class="truncate text-title-3 font-medium text-fg">{project.name}</span>
              <span class="truncate text-callout text-muted">{about(project)}</span>
            </span>
            <span class="health">
              <StatusDot meta={state.meta} size={8} />
              {state.text}
            </span>
          </button>
          {#if open}
            <ul class="tray" data-layout={layout}>
              {#each project.resources as resource (resource.name)}
                {@const status = resourceStatus(resource.status)}
                <li class="card">
                  <a href="/screens/app" class="flex min-w-0 items-center gap-3">
                    <Tile kind={resource.kind} size={layout === 'grid' ? '2.75rem' : '2rem'} />
                    <span class="grid min-w-0">
                      <span class="truncate text-headline font-medium text-fg">{resource.name}</span
                      >
                      <span class="truncate text-callout text-muted">{resource.detail}</span>
                    </span>
                  </a>
                  <p class="foot">
                    <StatusDot meta={status} size={8} />
                    <span class="flex-1 text-fg">{status.label}</span>
                    <span class="text-muted tabular-nums">{resource.when}</span>
                  </p>
                </li>
              {/each}
            </ul>
          {/if}
        </section>
      {:else}
        <EmptyState title="No apps match “{query.trim()}”" description="Try another name.">
          <Button onclick={() => (query = '')}>Clear search</Button>
        </EmptyState>
      {/each}
    </div>
    <aside class="grid min-w-0 content-start gap-4" aria-label="Activity"><Activity /></aside>
  </div>
</Screen>

<style>
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1.5rem;
  }
  @container (width >= 66rem) {
    .columns {
      grid-template-columns: minmax(0, 1fr) 18rem;
    }
  }
  .project {
    --card-r: 0.75rem;
    --tray-pad: 0.625rem;
    min-width: 0;
    overflow: clip;
    border-radius: calc((var(--card-r) + var(--tray-pad)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .head {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    height: 5rem;
    padding: 0 1.25rem 0 0.75rem;
    border: 0;
    background: none;
    color: inherit;
    cursor: pointer;
  }
  .head:focus-visible {
    outline-offset: -2px;
    border-radius: inherit;
  }
  .chevron {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 50%;
    color: var(--text-muted);
    transition: transform var(--dur-base) var(--ease-out);
  }
  .chevron[data-open] {
    transform: rotate(90deg);
  }
  .head:hover .chevron {
    background: var(--bg-hover);
  }
  .health {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.5rem;
    color: var(--text-muted);
    font-size: var(--text-callout);
  }
  @container (width < 32rem) {
    .chevron {
      display: none;
    }
  }
  .tray {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 13.5rem), 1fr));
    gap: 0.5rem;
    padding: var(--tray-pad);
    background: var(--bg-app);
    box-shadow: inset 0 1px 0 var(--border-default);
  }
  .card {
    position: relative;
    display: grid;
    gap: 1rem;
    min-width: 0;
    padding: 1rem;
    border-radius: calc(var(--card-r) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .card a {
    text-decoration: none;
  }
  .card a::after {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    content: '';
  }
  .card:hover {
    background: var(--bg-hover);
  }
  .foot {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding-top: 0.75rem;
    border-top: 1px solid var(--border-default);
    font-size: var(--text-callout);
  }
  .tray[data-layout='list'] {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    padding: 0;
    background: none;
  }
  .tray[data-layout='list'] .card {
    grid-template-columns: minmax(0, 1fr) 11rem;
    align-items: center;
    padding: 0.625rem 1.25rem;
    border-radius: 0;
    box-shadow: inset 0 1px 0 var(--border-default);
  }
  .tray[data-layout='list'] .foot {
    padding: 0;
    border: 0;
  }
</style>
