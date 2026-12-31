<script lang="ts">
  import { group, lift, tip } from '@orchardlabs/ui';
  import { Check, KeyRound, LayoutDashboard, Rocket, ScrollText, Settings } from 'lucide-svelte';

  const environments = [
    { id: 'production', name: 'Production', note: 'main, 4 minutes ago' },
    { id: 'staging', name: 'Staging', note: 'release/2.8, 1 hour ago' },
    { id: 'preview', name: 'Preview', note: 'Building, not ready yet', disabled: true }
  ];
  const sections = [
    { id: 'overview', name: 'Overview', icon: LayoutDashboard },
    { id: 'deployments', name: 'Deployments', icon: Rocket },
    { id: 'logs', name: 'Logs', icon: ScrollText },
    { id: 'environment', name: 'Environment', icon: KeyRound },
    { id: 'settings', name: 'Settings', icon: Settings }
  ];
  const members = [
    { name: 'Amara Okafor', tone: 'blue' },
    { name: 'Jun Tanaka', tone: 'green' },
    { name: 'Lea Moreau', tone: 'amber' },
    { name: 'Sam Rivera', tone: 'accent' },
    { name: 'Noor Haddad', tone: 'blue' }
  ];
  const initials = (name: string) =>
    name
      .split(' ')
      .map((part) => part[0])
      .join('');

  let environment = $state('production');
  let section = $state('overview');
</script>

<div class="groups">
  <ul class="cards" aria-label="Environment" {@attach group('dim')}>
    {#each environments as item (item.id)}
      <li>
        <button
          type="button"
          class="card"
          data-surface="card"
          aria-pressed={environment === item.id}
          disabled={item.disabled}
          onclick={() => (environment = item.id)}
          {@attach lift('card')}
        >
          <span class="min-w-0">
            <span class="name">{item.name}</span>
            <span class="note">{item.note}</span>
          </span>
          <span class="tick">
            {#if environment === item.id}<Check
                size={16}
                class="chosen-mark"
                aria-hidden="true"
              />{/if}
          </span>
        </button>
      </li>
    {/each}
  </ul>

  <div class="pair">
    <nav class="nav" aria-label="App sections" {@attach group('plate')}>
      {#each sections as item (item.id)}
        {@const Icon = item.icon}
        <button
          type="button"
          class="item"
          aria-current={section === item.id ? 'page' : undefined}
          onclick={() => (section = item.id)}
        >
          <Icon size={16} aria-hidden="true" />
          {item.name}
        </button>
      {/each}
    </nav>

    <ul class="stack" aria-label="Members" {@attach group('part')}>
      {#each members as member (member.name)}
        <li class="avatar avatar--{member.tone}" {@attach tip(() => member.name)}>
          <span aria-hidden="true">{initials(member.name)}</span>
          <span class="sr-only">{member.name}</span>
        </li>
      {/each}
    </ul>
  </div>
</div>

<style>
  .groups {
    display: grid;
    gap: var(--space-6);
  }
  .cards {
    display: grid;
    gap: var(--space-4);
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
  .card:disabled {
    cursor: default;
  }
  .card:disabled .name {
    color: var(--text-muted);
  }
  .card[aria-pressed='true'] {
    background: color-mix(in oklab, var(--accent) 8%, var(--bg-surface));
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
  .tick {
    display: grid;
    flex: none;
    width: 1rem;
  }
  :global(.chosen-mark) {
    flex: none;
    color: var(--accent-9);
  }
  .pair {
    display: grid;
    gap: var(--space-6);
    align-items: start;
  }
  .nav {
    display: grid;
    gap: var(--space-1);
    max-width: 16rem;
  }
  .item {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: 2.25rem;
    padding: 0 var(--space-3);
    border-radius: var(--radius-control);
    corner-shape: var(--corner-capsule);
    color: var(--text-muted);
    font-size: var(--text-callout);
    text-align: left;
    cursor: pointer;
  }
  .item[aria-current] {
    color: var(--text-default);
    font-weight: var(--weight-medium);
    box-shadow: var(--mark-edge);
  }
  .item[aria-current] :global(svg) {
    color: var(--accent-9);
  }
  .stack {
    display: flex;
    padding: var(--space-1) 0;
  }
  .avatar {
    display: grid;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    margin-left: calc(var(--space-2) * -1);
    border-radius: 50%;
    box-shadow: 0 0 0 2px var(--bg-surface);
    font-size: var(--text-footnote);
    font-weight: var(--weight-medium);
  }
  .avatar:first-child {
    margin-left: 0;
  }
  .avatar--blue {
    background: var(--blue-9);
    color: var(--neutral-app);
  }
  .avatar--green {
    background: var(--green-9);
    color: var(--neutral-app);
  }
  .avatar--amber {
    background: var(--amber-9);
    color: var(--neutral-app);
  }
  .avatar--accent {
    background: var(--accent-9);
    color: var(--neutral-app);
  }
  @media (width >= 48rem) {
    .cards {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .pair {
      grid-template-columns: 16rem minmax(0, 1fr);
    }
  }
</style>
