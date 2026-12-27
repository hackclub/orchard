<script lang="ts">
  import {
    Avatar,
    Badge,
    Button,
    Card,
    Metric,
    Progress,
    SegmentedControl,
    StatusBadge,
    Table,
    ToggleRow,
    resourceStatus,
    type TableColumn
  } from '@orchardlabs/ui';
  import { Check, Moon, RotateCcw, Sun } from 'lucide-svelte';
  import { PRESETS, theme } from './theme.svelte';

  type App = { name: string; status: string; visits: number };

  const apps: App[] = [
    { name: 'storefront', status: 'running', visits: 48210 },
    { name: 'checkout', status: 'running', visits: 12904 },
    { name: 'image-resizer', status: 'failed', visits: 3120 },
    { name: 'nightly-export', status: 'stopped', visits: 0 }
  ];
  const columns: TableColumn<App>[] = [
    { id: 'name', label: 'App', width: 'minmax(0, 1.4fr)', sortable: true },
    { id: 'status', label: 'Status', width: 'minmax(0, 1fr)' },
    { id: 'visits', label: 'Visits', numeric: true, sortable: true }
  ];

  const traffic = {
    day: {
      total: '6,841',
      change: '+4% on yesterday',
      bars: [18, 12, 9, 14, 26, 41, 58, 72, 66, 81, 94, 78, 62, 49]
    },
    week: {
      total: '48,210',
      change: '+12% on last week',
      bars: [44, 52, 47, 61, 58, 36, 32, 55, 63, 71, 68, 84, 59, 92]
    },
    month: {
      total: '193,577',
      change: '+31% on last month',
      bars: [28, 34, 31, 42, 46, 44, 53, 57, 55, 66, 71, 78, 86, 97]
    }
  };
  let period = $state<keyof typeof traffic>('week');
  const shown = $derived(traffic[period]);

  const steps = [
    { label: 'Build image', until: 55 },
    { label: 'Run checks', until: 82 },
    { label: 'Go live', until: 100 }
  ];
  let progress = $state(0);
  const live = $derived(progress >= 100);

  $effect(() => {
    if (live) return;
    const timer = setInterval(() => (progress = Math.min(100, progress + 2)), 120);
    return () => clearInterval(timer);
  });

  const people = [
    { name: 'Ada Lovelace', role: 'Owner' },
    { name: 'Grace Hopper', role: 'Admin' },
    { name: 'Alan Turing', role: 'Member' }
  ];

  let previews = $state(true);
  let sleep = $state(false);
  let backups = $state(true);

  const hue = $derived(theme.hue ?? PRESETS[0].hue);
</script>

<div class="wall">
  <div class="column side">
    <Card title="storefront" description="main, 3 files changed">
      {#snippet actions()}
        <StatusBadge
          meta={live ? resourceStatus('running') : resourceStatus('running', 'building')}
        />
      {/snippet}
      <div class="grid gap-4">
        <Progress label="Deploy" value={progress} showValue />
        <ol class="grid gap-2.5 text-body">
          {#each steps as step, i (step.label)}
            {@const done = progress >= step.until}
            {@const active = !done && progress >= (steps[i - 1]?.until ?? 0)}
            <li class="flex items-center gap-2.5 {done || active ? 'text-fg' : 'text-muted'}">
              <span class="step" data-done={done || undefined} data-active={active || undefined}>
                {#if done}<Check size={11} strokeWidth={3} aria-hidden="true" />{/if}
              </span>
              {step.label}
            </li>
          {/each}
        </ol>
      </div>
      {#snippet footer()}
        <Button size="sm" icon={RotateCcw} disabled={!live} onclick={() => (progress = 0)}
          >Deploy again</Button
        >
      {/snippet}
    </Card>

    <Card title="Members">
      <ul class="grid gap-3.5">
        {#each people as person (person.name)}
          <li class="flex items-center gap-3 text-body">
            <Avatar user={{ name: person.name }} size={32} alt="" />
            <span class="min-w-0 flex-1 truncate font-medium text-fg">{person.name}</span>
            <Badge tone={person.role === 'Owner' ? 'accent' : 'neutral'}>{person.role}</Badge>
          </li>
        {/each}
      </ul>
    </Card>
  </div>

  <div class="column middle">
    <Card title="Traffic">
      {#snippet actions()}
        <SegmentedControl
          size="sm"
          label="Traffic period"
          value={period}
          onchange={(value) => (period = value as keyof typeof traffic)}
          options={[
            { value: 'day', label: 'Day' },
            { value: 'week', label: 'Week' },
            { value: 'month', label: 'Month' }
          ]}
        />
      {/snippet}
      <div class="grid gap-6">
        <Metric label="Visitors" value={shown.total} detail={shown.change} tone="success" />
        <div class="chart" role="img" aria-label="Visitors by {period}, {shown.total} in total">
          {#each shown.bars as height, i (i)}
            <span style:height="{height}%"></span>
          {/each}
        </div>
      </div>
    </Card>

    <Card title="Apps" flush>
      <Table {columns} rows={apps} rowKey={(app) => app.name} label="Apps in the preview">
        {#snippet cell(app, column)}
          {#if column.id === 'status'}
            <StatusBadge meta={resourceStatus(app.status)} variant="plain" />
          {:else if column.id === 'visits'}
            {app.visits.toLocaleString('en')}
          {:else}
            {app.name}
          {/if}
        {/snippet}
      </Table>
    </Card>
  </div>

  <div class="column side">
    <Card title="Make it yours" description="One token recolours everything.">
      <div class="grid gap-4">
        <div class="flex justify-between gap-2">
          {#each PRESETS as preset (preset.name)}
            <button
              type="button"
              class="swatch"
              style:--swatch="oklch(0.62 0.19 {preset.hue})"
              aria-label="Use {preset.name} accent"
              aria-pressed={hue === preset.hue}
              title={preset.name}
              onclick={() => theme.setHue(preset.hue)}
            ></button>
          {/each}
        </div>
        <SegmentedControl
          grow
          label="Theme"
          value={theme.dark ? 'dark' : 'light'}
          onchange={(value) => {
            if ((value === 'dark') !== theme.dark) theme.toggleScheme();
          }}
          options={[
            { value: 'light', label: 'Light', icon: Sun },
            { value: 'dark', label: 'Dark', icon: Moon }
          ]}
        />
      </div>
    </Card>

    <Card title="Settings">
      <div class="grid gap-4">
        <ToggleRow
          bind:checked={previews}
          label="Preview deployments"
          hint="One per pull request"
        />
        <ToggleRow bind:checked={sleep} label="Sleep when idle" hint="Wakes on the next request" />
        <ToggleRow bind:checked={backups} label="Nightly backups" hint="Kept for 30 days" />
      </div>
    </Card>
  </div>
</div>

<style>
  .wall {
    display: grid;
    gap: 1rem;
    text-align: left;
  }
  .column {
    display: grid;
    align-content: start;
    gap: 1rem;
    min-width: 0;
  }
  .column > :global(*) {
    box-shadow: var(--elev-3);
  }
  .middle {
    order: -1;
  }
  @media (width >= 48rem) {
    .wall {
      grid-template-columns: 1fr 1fr;
    }
    .middle {
      grid-column: 1 / -1;
    }
  }
  @media (width >= 68rem) {
    .wall {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.55fr) minmax(0, 1fr);
    }
    .middle {
      grid-column: auto;
      order: 0;
    }
    .side {
      padding-top: 3.5rem;
    }
  }
  .step {
    display: grid;
    place-items: center;
    width: 1.125rem;
    height: 1.125rem;
    border-radius: 999px;
    box-shadow: inset 0 0 0 1.5px var(--border-strong);
    color: var(--on-solid);
    transition: background-color var(--dur-base) var(--ease-out);
  }
  .step[data-active] {
    box-shadow: inset 0 0 0 1.5px var(--accent);
  }
  .step[data-done] {
    background: var(--status-success-solid);
    box-shadow: none;
  }
  .chart {
    display: flex;
    align-items: flex-end;
    gap: 0.375rem;
    height: 9rem;
  }
  .chart span {
    flex: 1;
    border-radius: 0.375rem;
    background: color-mix(in oklab, var(--accent) 26%, transparent);
    transition:
      height 480ms var(--ease-out),
      background-color var(--dur-fast) var(--ease-out);
  }
  .chart span:last-child,
  .chart span:hover {
    background: var(--accent);
  }
  .swatch {
    width: 2.25rem;
    height: 2.25rem;
    border: 3px solid var(--bg-surface);
    border-radius: 999px;
    background: var(--swatch);
    box-shadow: 0 0 0 1px var(--border-default);
    cursor: pointer;
    transition: box-shadow var(--dur-fast) var(--ease-out);
  }
  .swatch:hover {
    box-shadow: 0 0 0 1px var(--border-strong);
  }
  .swatch[aria-pressed='true'] {
    box-shadow: 0 0 0 2px var(--swatch);
  }
</style>
