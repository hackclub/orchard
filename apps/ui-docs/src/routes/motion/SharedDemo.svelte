<script lang="ts">
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { group, press, shared, StatusBadge, statusMeta, lift } from '@orchardlabs/ui';
  import { ArrowLeft, ChevronRight, Database, Globe, Mail } from 'lucide-svelte';

  const FINISH = 4000;

  let built = $state(false);

  const running = statusMeta('success', 'Running');
  const building = statusMeta('progress', 'Building');

  const apps = $derived([
    {
      id: 'storefront',
      name: 'Storefront',
      status: running,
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
      status: running,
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
      status: built ? running : building,
      icon: Mail,
      color: 'amber',
      facts: [
        ['Queue', '41 waiting'],
        ['Replicas', '1'],
        ['Last deployment', '26 Dec 2026, 18:40']
      ]
    }
  ]);

  const open = $derived(apps.find((app) => app.id === page.url.searchParams.get('app')));

  onMount(() => {
    const timer = setTimeout(() => (built = true), FINISH);
    return () => clearTimeout(timer);
  });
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
        <span
          class="icon icon--lg icon--{open.color}"
          data-tile
          {@attach shared(`app-icon-${open.id}`)}
        >
          <Icon size={28} aria-hidden="true" />
        </span>
        <div class="min-w-0">
          <h3 class="title" {@attach shared(`app-name-${open.id}`)}>{open.name}</h3>
          <p class="status"><StatusBadge meta={open.status} variant="plain" /></p>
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
    <ul class="apps" aria-label="Apps" {@attach group('plate', { rows: '.app' })}>
      {#each apps as app (app.id)}
        {@const Icon = app.icon}
        <li>
          <a class="app" href="?app={app.id}" data-sveltekit-noscroll {@attach lift('row')}>
            <span class="icon icon--{app.color}" data-tile {@attach shared(`app-icon-${app.id}`)}>
              <Icon size={16} aria-hidden="true" />
            </span>
            <span class="name" {@attach shared(`app-name-${app.id}`)}>{app.name}</span>
            <span class="status"><StatusBadge meta={app.status} variant="plain" /></span>
            <ChevronRight size={16} class="go" aria-hidden="true" />
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .views {
    min-height: 14.5rem;
  }
  .apps {
    position: relative;
    isolation: isolate;
  }
  .apps,
  .detail {
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  li {
    position: relative;
    padding: var(--space-1);
  }
  li:has(.app) + li:has(.app)::before {
    content: '';
    position: absolute;
    top: 0;
    right: 0;
    left: 3.75rem;
    height: 1px;
    background: var(--border-default);
    transition: opacity var(--fade-out) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    li:hover::before,
    li:hover + li::before {
      opacity: 0;
    }
  }
  .app {
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr) auto;
    gap: var(--space-3);
    align-items: center;
    height: 3rem;
    padding: 0 var(--space-4);
    border-radius: calc((var(--radius-card) - var(--space-1)) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .app .status {
    width: 5.5rem;
  }
  .app .status :global(.sb-label) {
    width: 4rem;
  }
  .app :global(.go) {
    color: var(--text-faint);
  }
  .icon {
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: calc(var(--radius-tile) * var(--corner-scale));
    mask: var(--squircle);
    corner-shape: var(--corner);
  }
  .icon--lg {
    width: 4rem;
    height: 4rem;
  }
  .icon--blue {
    background: var(--blue-9);
    color: var(--bg-surface);
  }
  .icon--green {
    background: var(--green-9);
    color: var(--bg-surface);
  }
  .icon--amber {
    background: var(--amber-9);
    color: var(--bg-surface);
  }
  .name {
    color: var(--text-default);
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
    white-space: nowrap;
  }
  .title {
    width: fit-content;
    color: var(--text-default);
    font-size: var(--text-title-2);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-title-2);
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
  .detail {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-4);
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
