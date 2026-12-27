<script lang="ts">
  import { page } from '$app/state';
  import { shared } from '@orchardlabs/ui';
  import { ArrowLeft, ChevronRight, Database, Globe, Mail } from 'lucide-svelte';

  const apps = [
    {
      id: 'storefront',
      name: 'Storefront',
      status: 'Running',
      tone: 'success',
      icon: Globe,
      color: 'blue',
      facts: [
        ['Domain', 'shop.example.com'],
        ['Replicas', '3'],
        ['Last deployment', '27 Dec 2026, 14:02']
      ]
    },
    {
      id: 'orders-db',
      name: 'Orders database',
      status: 'Running',
      tone: 'success',
      icon: Database,
      color: 'green',
      facts: [
        ['Engine', 'Postgres 17'],
        ['Storage', '6.2 GB of 10 GB'],
        ['Last backup', '27 Dec 2026, 03:00']
      ]
    },
    {
      id: 'mailer',
      name: 'Mailer',
      status: 'Building',
      tone: 'progress',
      icon: Mail,
      color: 'amber',
      facts: [
        ['Queue', '41 waiting'],
        ['Replicas', '1'],
        ['Last deployment', '26 Dec 2026, 18:40']
      ]
    }
  ];

  const open = $derived(apps.find((app) => app.id === page.url.searchParams.get('app')));
</script>

<div class="views">
  {#if open}
    {@const Icon = open.icon}
    <div class="detail">
      <a class="back" href={page.url.pathname} data-sveltekit-noscroll>
        <ArrowLeft size={16} aria-hidden="true" />
        All apps
      </a>
      <div class="head">
        <span class="icon icon--lg icon--{open.color}" {@attach shared(`app-icon-${open.id}`)}>
          <Icon size={28} aria-hidden="true" />
        </span>
        <div class="min-w-0">
          <h3 class="title" {@attach shared(`app-name-${open.id}`)}>{open.name}</h3>
          <p class="status" {@attach shared(`app-status-${open.id}`)}>
            <span class="dot dot--{open.tone}" aria-hidden="true"></span>
            {open.status}
          </p>
        </div>
      </div>
      <dl class="facts">
        {#each open.facts as [name, value] (name)}
          <div>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        {/each}
      </dl>
    </div>
  {:else}
    <ul class="apps" aria-label="Apps">
      {#each apps as app (app.id)}
        {@const Icon = app.icon}
        <li>
          <a class="app" href="?app={app.id}" data-sveltekit-noscroll>
            <span class="icon icon--{app.color}" {@attach shared(`app-icon-${app.id}`)}>
              <Icon size={16} aria-hidden="true" />
            </span>
            <span class="name" {@attach shared(`app-name-${app.id}`)}>{app.name}</span>
            <span class="status" {@attach shared(`app-status-${app.id}`)}>
              <span class="dot dot--{app.tone}" aria-hidden="true"></span>
              {app.status}
            </span>
            <ChevronRight size={16} class="go" aria-hidden="true" />
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .views {
    min-height: 13.5rem;
  }
  .apps {
    display: grid;
    gap: var(--space-2);
  }
  .app {
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr) auto;
    gap: var(--space-3);
    align-items: center;
    height: 3.5rem;
    padding: 0 var(--space-3);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .app .status {
    justify-self: end;
  }
  .app :global(.go) {
    color: var(--text-faint);
  }
  .icon {
    display: grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .icon--lg {
    width: 4rem;
    height: 4rem;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
  }
  .icon--blue {
    background: var(--blue-9);
    color: var(--blue-contrast);
  }
  .icon--green {
    background: var(--green-9);
    color: var(--green-contrast);
  }
  .icon--amber {
    background: var(--amber-9);
    color: var(--amber-contrast);
  }
  .name {
    color: var(--text-default);
    font-size: var(--text-callout);
    font-weight: 500;
    white-space: nowrap;
  }
  .title {
    width: fit-content;
    color: var(--text-default);
    font-size: var(--text-title-2);
    font-weight: 600;
    line-height: 1.75rem;
    white-space: nowrap;
  }
  .status {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: fit-content;
    color: var(--text-muted);
    font-size: var(--text-footnote);
    white-space: nowrap;
  }
  .dot {
    flex: none;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
  }
  .dot--success {
    background: var(--status-success);
  }
  .dot--progress {
    background: var(--status-progress);
  }
  .detail {
    display: grid;
    gap: var(--space-4);
  }
  .back {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: fit-content;
    color: var(--text-muted);
    font-size: var(--text-callout);
  }
  .head {
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }
  .facts {
    display: grid;
    gap: var(--space-2);
    font-size: var(--text-callout);
  }
  .facts > div {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
  }
  dt {
    color: var(--text-muted);
  }
  dd {
    color: var(--text-default);
  }
  @media (width >= 48rem) {
    .facts {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .facts > div {
      display: grid;
      gap: var(--space-1);
    }
  }
</style>
