<script lang="ts">
  import { tick } from 'svelte';
  import { arrive, depart, reflow, resize } from '@orchardlabs/ui';
  import { Button, IconButton, SearchField } from '@orchardlabs/ui';
  import { ArrowDownAZ, Plus, Trash2 } from 'lucide-svelte';

  const pool = [
    ['SENTRY_DSN', 'https://o41.ingest.sentry.io/77'],
    ['LOG_LEVEL', 'info'],
    ['STRIPE_WEBHOOK_SECRET', 'whsec_3f9a'],
    ['FEATURE_CHECKOUT_V2', 'true'],
    ['SMTP_HOST', 'smtp.example.com'],
    ['CACHE_TTL_SECONDS', '300']
  ];

  let next = 0;
  let rows = $state([
    { id: 1, key: 'DATABASE_URL', value: 'postgres://storefront@db:5432/shop' },
    { id: 2, key: 'REDIS_URL', value: 'redis://cache:6379' },
    { id: 3, key: 'PORT', value: '3000' },
    { id: 4, key: 'NODE_ENV', value: 'production' }
  ]);
  let query = $state('');
  const shown = $derived(
    rows.filter((row) => row.key.toLowerCase().includes(query.trim().toLowerCase()))
  );
  let list = $state<HTMLElement>();
  let adder = $state<HTMLElement>();

  function add() {
    const [key, value] = pool[next % pool.length];
    const round = Math.floor(next / pool.length);
    next += 1;
    rows.unshift({ id: 100 + next, key: round ? `${key}_${round + 1}` : key, value });
  }

  async function remove(id: number) {
    const at = shown.findIndex((row) => row.id === id);
    const after = shown[at + 1] ?? shown[at - 1];
    rows.splice(
      rows.findIndex((row) => row.id === id),
      1
    );
    await tick();
    const target = after
      ? list?.querySelector<HTMLElement>(`[data-row="${after.id}"] button`)
      : adder?.querySelector<HTMLElement>('button');
    target?.focus();
  }

  function sort() {
    rows.sort((a, b) => a.key.localeCompare(b.key));
  }
</script>

<div class="grid gap-4">
  <div class="flex flex-wrap gap-2" bind:this={adder}>
    <Button icon={Plus} onclick={add}>Add variable</Button>
    <Button icon={ArrowDownAZ} onclick={sort} disabled={rows.length < 2}>Sort by name</Button>
    <SearchField bind:value={query} label="Filter variables" placeholder="Filter variables" />
  </div>
  <ul
    class="vars"
    aria-label="Environment variables"
    bind:this={list}
    {@attach reflow()}
    {@attach resize()}
  >
    {#each shown as row (row.id)}
      <li class="var" data-row={row.id} data-truncates in:arrive out:depart>
        <span class="key">{row.key}</span>
        <span class="value" title={row.value}>{row.value}</span>
        <IconButton
          icon={Trash2}
          label="Remove {row.key}"
          size="sm"
          onclick={() => remove(row.id)}
        />
      </li>
    {/each}
  </ul>
  <p class="count tabular-nums" aria-live="polite">
    {#if query.trim()}
      {shown.length} of {rows.length} variables
    {:else}
      {rows.length === 1 ? '1 variable' : `${rows.length} variables`}
    {/if}
  </p>
</div>

<style>
  .vars {
    display: grid;
    gap: var(--space-2);
  }
  .var {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) auto;
    gap: var(--space-3);
    align-items: center;
    height: 2.75rem;
    padding: 0 var(--space-2) 0 var(--space-3);
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
  }
  .key,
  .value {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .key {
    color: var(--text-default);
  }
  .value {
    color: var(--text-muted);
  }
  .count {
    color: var(--text-muted);
    font-size: var(--text-footnote);
  }
</style>
