<script lang="ts">
  import { tick } from 'svelte';
  import { arrive, depart, reflow, resize, tip } from '@orchardlabs/ui';
  import { Button, IconButton } from '@orchardlabs/ui';
  import { ArrowDownAZ, Plus, Trash2, Undo2 } from 'lucide-svelte';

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
  let removed = $state<{ row: (typeof rows)[number]; at: number } | null>(null);
  let list = $state<HTMLElement>();
  let adder = $state<HTMLElement>();

  function add() {
    const [key, value] = pool[next % pool.length];
    const round = Math.floor(next / pool.length);
    next += 1;
    rows.unshift({ id: 100 + next, key: round ? `${key}_${round + 1}` : key, value });
  }

  async function remove(id: number) {
    const at = rows.findIndex((row) => row.id === id);
    if (at < 0) return;
    const after = rows[at + 1] ?? rows[at - 1];
    const [row] = rows.splice(at, 1);
    removed = { row, at };
    await tick();
    const target = after
      ? list?.querySelector<HTMLElement>(`[data-row="${after.id}"] button`)
      : adder?.querySelector<HTMLElement>('button');
    target?.focus();
  }

  async function undo() {
    if (!removed) return;
    const { row, at } = removed;
    removed = null;
    rows.splice(Math.min(at, rows.length), 0, row);
    await tick();
    list?.querySelector<HTMLElement>(`[data-row="${row.id}"] button`)?.focus();
  }

  function sort() {
    rows.sort((a, b) => a.key.localeCompare(b.key));
  }
</script>

<div class="grid gap-4">
  <div class="flex flex-wrap gap-2" data-actions bind:this={adder}>
    <Button icon={Plus} onclick={add}>Add variable</Button>
    <Button icon={ArrowDownAZ} onclick={sort} disabled={rows.length < 2}>Sort by name</Button>
    <Button icon={Undo2} onclick={undo} disabled={!removed}>Undo</Button>
  </div>
  <ul
    class="vars"
    aria-label="Environment variables"
    bind:this={list}
    {@attach reflow()}
    {@attach resize()}
  >
    {#each rows as row (row.id)}
      <li class="var" data-row={row.id} data-truncates in:arrive out:depart>
        <span class="key">{row.key}</span>
        <span class="value" {@attach tip(() => row.value)}>{row.value}</span>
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
    {rows.length === 1 ? '1 variable' : `${rows.length} variables`}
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
    border-radius: var(--radius-control-lg);
    corner-shape: var(--corner-capsule);
    background: var(--depth-sheen), var(--bg-surface);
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
