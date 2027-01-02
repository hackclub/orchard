<script lang="ts">
  import { ActivityGroup, ActivityRow, Button, StatusDot, lift } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Check, CircleX, Info, Loader, RotateCcw, TriangleAlert } from 'lucide-svelte';
  import { LONG } from '../demo';

  const live = { kind: 'success', label: 'Live', icon: Check } as const;
  const failed = { kind: 'error', label: 'Failed', icon: CircleX } as const;
  const busy = { kind: 'progress', label: 'Building', icon: Loader } as const;
  const old = { kind: 'neutral', label: 'Replaced', icon: Check } as const;
  const statuses = [
    { kind: 'success', label: 'Live', icon: Check },
    { kind: 'error', label: 'Failed', icon: CircleX },
    { kind: 'warning', label: 'Slow', icon: TriangleAlert },
    { kind: 'info', label: 'Queued', icon: Info },
    { kind: 'progress', label: 'Building', icon: Loader },
    { kind: 'neutral', label: 'Replaced', icon: Check }
  ] as const;

  let selected = $state('42');

  const props = [
    { name: 'tile', type: 'Snippet', description: 'Icon, avatar or status at the start.' },
    { name: 'title', type: 'string | Snippet', description: 'What happened.' },
    { name: 'meta', type: 'string | Snippet', description: 'Line under the title.' },
    { name: 'time', type: 'string | Snippet', description: 'When it happened.' },
    {
      name: 'actions',
      type: 'Snippet',
      description: 'Buttons that take the place of the time on hover and focus.'
    },
    {
      name: 'tone',
      type: "'success' | 'error' | 'warning' | 'info' | 'neutral' | 'progress'",
      default: "'neutral'",
      description: 'Colour of the flash when the row changes.'
    },
    { name: 'muted', type: 'boolean', default: 'false', description: 'Quietens the title.' },
    { name: 'struck', type: 'boolean', default: 'false', description: 'Crosses the title out.' },
    {
      name: 'pinned',
      type: 'boolean',
      default: 'false',
      description: 'Keeps the actions visible and drops the hover fill.'
    },
    { name: 'selected', type: 'boolean', default: 'false', description: 'Marks the current row.' }
  ];
</script>

{#snippet dot(meta: typeof live | typeof failed | typeof busy | typeof old)}
  <StatusDot {meta} />
{/snippet}
{#snippet liveTile()}{@render dot(live)}{/snippet}
{#snippet failedTile()}{@render dot(failed)}{/snippet}
{#snippet busyTile()}{@render dot(busy)}{/snippet}
{#snippet oldTile()}{@render dot(old)}{/snippet}
{#snippet again()}<Button size="sm" icon={RotateCcw}>Roll back</Button>{/snippet}

<ComponentDoc
  title="Activity row"
  truncates
  {props}
  guide={['Say what happened to which thing.', 'Repeat the status in the title.']}
>
  <StateGrid columns={2}>
    <State label="Title, meta and time" align="fill">
      <ActivityGroup>
        <ActivityRow
          tile={liveTile}
          title="Add gift cards to checkout"
          meta="main, a1b2c3d"
          time="4m ago"
        />
      </ActivityGroup>
    </State>
    <State label="Title only" align="fill">
      <ActivityGroup><ActivityRow tile={busyTile} title="Building" /></ActivityGroup>
    </State>
    <State label="Actions on hover" align="fill">
      <ActivityGroup>
        <ActivityRow
          tile={liveTile}
          title="Retry failed webhooks"
          meta="main, d4e5f6a"
          time="2h ago"
          actions={again}
        />
      </ActivityGroup>
    </State>
    <State label="Pinned" align="fill">
      <ActivityGroup>
        <ActivityRow
          pinned
          tile={failedTile}
          title="Build ran out of memory"
          meta="retry-webhooks, 7c8d9e0"
          actions={again}
        />
      </ActivityGroup>
    </State>
    <State label="Muted" align="fill">
      <ActivityGroup>
        <ActivityRow
          muted
          tile={oldTile}
          title="Fix the install steps"
          meta="main, 1f2e3d4"
          time="Mon"
        />
      </ActivityGroup>
    </State>
    <State label="Struck" align="fill">
      <ActivityGroup>
        <ActivityRow
          struck
          muted
          tile={oldTile}
          title="Try the new cache"
          meta="Rolled back"
          time="Mon"
        />
      </ActivityGroup>
    </State>
    <State label="Selected" align="fill">
      <ActivityGroup>
        <ActivityRow selected tile={liveTile} title="Release 42" meta="main" time="1h ago" />
      </ActivityGroup>
    </State>
    <State label="Every status" align="fill">
      <ActivityGroup>
        {#each statuses as meta (meta.kind)}
          <ActivityRow tone={meta.kind} title={meta.label} meta="main" time="4m ago">
            {#snippet tile()}<StatusDot {meta} />{/snippet}
          </ActivityRow>
        {/each}
      </ActivityGroup>
    </State>
    <State label="Click a row to select it" align="fill">
      <ActivityGroup label="Releases">
        {#each ['42', '41', '40'] as id (id)}
          <ActivityRow
            selected={selected === id}
            tile={liveTile}
            meta="main"
            time="{43 - Number(id)}h ago"
          >
            {#snippet title()}
              <button
                type="button"
                class="cursor-pointer rounded-control text-body"
                {@attach lift('text')}
                aria-pressed={selected === id}
                onclick={() => (selected = id)}>Release {id}</button
              >
            {/snippet}
          </ActivityRow>
        {/each}
      </ActivityGroup>
    </State>
    <State label="Long text" align="fill">
      <ActivityGroup>
        <ActivityRow
          tile={liveTile}
          title="Move every checkout request behind the new edge cache and keep sessions warm"
          meta={LONG}
          time="12m ago"
        />
      </ActivityGroup>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <ActivityGroup>
        <ActivityRow tile={liveTile} title="Add gift cards" meta="main" time="4m ago" />
      </ActivityGroup>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <ActivityGroup>
        <ActivityRow tile={liveTile} title="Success: live" meta="Live" time="4m ago" />
      </ActivityGroup>
    </div>
  {/snippet}
</ComponentDoc>
