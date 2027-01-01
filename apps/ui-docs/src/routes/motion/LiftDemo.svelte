<script lang="ts">
  import { group, lift } from '@orchardlabs/ui';
  import { Check, Cog, Database, Globe, Star, Zap } from 'lucide-svelte';

  const templates = [
    { id: 'web', name: 'Web app', note: 'Node 22, 1 replica', icon: Globe, tone: 'blue' },
    { id: 'postgres', name: 'Postgres', note: 'Version 17, 10 GB', icon: Database, tone: 'green' },
    { id: 'redis', name: 'Redis', note: 'Version 8, 256 MB', icon: Zap, tone: 'amber' },
    { id: 'worker', name: 'Background worker', note: 'Node 22, no port', icon: Cog, tone: 'accent' }
  ];
  const regions = [
    { id: 'fra', name: 'Frankfurt', note: '12 ms' },
    { id: 'iad', name: 'Virginia', note: '94 ms' },
    { id: 'sin', name: 'Singapore', note: '181 ms' }
  ];

  let template = $state('web');
  let region = $state('fra');
  let following = $state(false);
  let pinned = $state(false);
  const uid = $props.id();
</script>

<ul class="tiles" aria-label="Templates" {@attach group('dim')}>
  {#each templates as item (item.id)}
    {@const Icon = item.icon}
    <li>
      <button
        type="button"
        class="tile"
        aria-pressed={template === item.id}
        onclick={() => (template = item.id)}
        {@attach lift('tile')}
      >
        <span class="media media--{item.tone}">
          <span class="picture"><Icon size={44} aria-hidden="true" /></span>
        </span>
        <span class="caption">
          <span class="min-w-0">
            <span class="name">{item.name}</span>
            <span class="note">{item.note}</span>
          </span>
          {#if template === item.id}<Check size={16} class="chosen-mark" aria-hidden="true" />{/if}
        </span>
      </button>
    </li>
  {/each}
</ul>

<div class="kinds">
  <button
    type="button"
    class="card"
    data-surface="card"
    aria-pressed={pinned}
    onclick={() => (pinned = !pinned)}
    {@attach lift('card')}
  >
    <span class="min-w-0">
      <span class="name">Storefront</span>
      <span class="note">shop.example.com</span>
    </span>
    <span class="pin" data-on={pinned || undefined}>
      <Star size={16} fill={pinned ? 'currentColor' : 'none'} aria-hidden="true" />
      {pinned ? 'Pinned' : 'Pin'}
    </span>
  </button>

  <ul class="rows" aria-label="Region">
    {#each regions as item (item.id)}
      <li>
        <button
          type="button"
          class="row"
          aria-pressed={region === item.id}
          onclick={() => (region = item.id)}
          {@attach lift('row')}
        >
          <span class="name">{item.name}</span>
          <span class="note tabular-nums">{item.note}</span>
          <span class="tick">
            {#if region === item.id}<Check size={16} class="chosen-mark" aria-hidden="true" />{/if}
          </span>
        </button>
      </li>
    {/each}
  </ul>

  <div class="controls">
    <button
      type="button"
      class="control"
      aria-pressed={following}
      onclick={() => (following = !following)}
      {@attach lift('control')}
    >
      <span class="swap">
        <span aria-hidden={following} data-shown={!following || undefined}>Follow logs</span>
        <span aria-hidden={!following} data-shown={following || undefined}>Following logs</span>
      </span>
    </button>
    <button
      type="button"
      class="control"
      disabled
      aria-describedby="{uid}-why"
      {@attach lift('control')}>Roll back</button
    >
    <a href="#lift" class="link" {@attach lift('text')}>About lift</a>
    <p id="{uid}-why" class="why">No earlier deployment to roll back to</p>
  </div>
</div>

<style>
  .swap {
    display: grid;
  }
  .swap > span {
    grid-area: 1 / 1;
    visibility: hidden;
  }
  .swap > span[data-shown] {
    visibility: visible;
  }
  .why {
    flex-basis: 100%;
    color: var(--text-muted);
    font-size: var(--text-footnote);
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
  }
  .tile {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    width: 100%;
    padding: var(--space-1);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    text-align: left;
    cursor: pointer;
  }
  .tile[aria-pressed='true'],
  .card[aria-pressed='true'] {
    background: color-mix(in oklab, var(--accent) 8%, var(--bg-surface));
  }
  .media {
    display: grid;
    place-items: center;
    height: 6.5rem;
    overflow: clip;
    border-radius: calc((var(--radius-card) - var(--space-1)) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .media--blue {
    background: linear-gradient(160deg, var(--blue-solid), var(--blue-solid-hover));
    color: var(--on-solid);
  }
  .media--green {
    background: linear-gradient(160deg, var(--green-solid), var(--green-solid-hover));
    color: var(--on-solid);
  }
  .media--amber {
    background: linear-gradient(160deg, var(--amber-solid), var(--amber-solid-hover));
    color: var(--on-solid);
  }
  .media--accent {
    background: linear-gradient(160deg, var(--accent-solid), var(--accent-solid-hover));
    color: var(--on-solid);
  }
  .picture {
    display: grid;
  }
  .caption {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    min-height: 2.5rem;
    padding: 0 var(--space-3) var(--space-3);
  }
  .name,
  .note {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name {
    color: var(--text-default);
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
    line-height: var(--lh-callout);
  }
  .note {
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  button:active .note {
    color: var(--text-default);
  }
  :global(.chosen-mark) {
    flex: none;
    color: var(--accent-9);
  }
  .kinds {
    display: grid;
    gap: var(--space-6);
    align-items: start;
  }
  .card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    width: 100%;
    padding: var(--card-pad);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    text-align: left;
    cursor: pointer;
  }
  .pin {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--gap-control-sm);
    color: var(--text-muted);
    font-size: var(--text-footnote);
  }
  .pin[data-on] {
    color: var(--accent-9);
  }
  .rows {
    display: grid;
    gap: var(--space-1);
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto 1rem;
    gap: var(--space-3);
    align-items: center;
    width: 100%;
    height: 2.5rem;
    padding: 0 var(--space-3);
    border-radius: var(--radius-control);
    corner-shape: var(--corner-capsule);
    text-align: left;
    cursor: pointer;
  }
  .tick {
    display: grid;
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gap-control);
  }
  .control {
    height: var(--control-md);
    padding: 0 var(--control-pad);
    border-radius: var(--radius-control);
    corner-shape: var(--corner-capsule);
    background: var(--bg-surface);
    box-shadow: var(--elev-1);
    color: var(--text-default);
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
    cursor: pointer;
  }
  .link {
    align-self: center;
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
    color: var(--text-link);
    font-size: var(--text-callout);
  }
  .control:disabled {
    color: var(--text-faint);
    cursor: default;
  }
  @media (width >= 48rem) {
    .tiles {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .kinds {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
