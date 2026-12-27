<script lang="ts">
  import { CalendarClock, MoreVertical, Pause, Pencil, Play, Trash2 } from 'lucide-svelte';
  import StatusBadge from '../content/StatusBadge.svelte';
  import { runStatus } from '../content/status';
  import Button from '../forms/Button.svelte';
  import Menu from '../overlays/Menu.svelte';
  import MenuItem from '../overlays/MenuItem.svelte';
  import LiveDuration from './LiveDuration.svelte';
  import RunHistoryStrip from './RunHistoryStrip.svelte';
  import ScheduleBadge from './ScheduleBadge.svelte';
  import { timeAgo } from './time';
  import type { JobCardProps } from './types';

  let {
    job,
    href,
    next = undefined,
    editHref = undefined,
    runHref = undefined,
    starting = false,
    onrun,
    ontogglepause,
    ondelete
  }: JobCardProps = $props();

  const active = $derived(job.lastRun?.status === 'pending' || job.lastRun?.status === 'running');
</script>

<div class="fit">
  <article class="card" aria-label={job.name}>
    <div class="main">
      <div class="title">
        <a class="name" {href} title={job.name}>{job.name}</a>
        {#if job.projectName}
          <span class="project" title={job.projectName}>{job.projectName}</span>
        {/if}
      </div>
      {#if job.description}<p class="description">{job.description}</p>{/if}
      <div class="meta">
        <ScheduleBadge
          scheduleCron={job.scheduleCron}
          timeZone={job.timeZone}
          enabled={job.enabled}
        />
        {#if next && job.enabled}
          <span class="next"><CalendarClock size={12} aria-hidden="true" />next {next}</span>
        {/if}
      </div>
    </div>

    <div class="history">
      {#if job.recentRuns?.length}<RunHistoryStrip runs={job.recentRuns} href={runHref} />{/if}
    </div>

    <div class="last">
      {#if job.lastRun}
        <StatusBadge meta={runStatus(job.lastRun.status)} />
        {#if active}
          <LiveDuration startedAt={job.lastRun.startedAt} />
        {:else}
          <span class="when">{timeAgo(job.lastRun.finishedAt ?? job.lastRun.createdAt)}</span>
        {/if}
      {:else}
        <span class="when">Never run</span>
      {/if}
    </div>

    <div class="actions">
      <Button variant="ghost" size="sm" loading={starting} onclick={onrun}>
        <Play size={13} />
        Run
      </Button>
      <Menu label="Actions for {job.name}">
        {#snippet trigger(props)}
          <button type="button" class="more" aria-label="Actions for {job.name}" {...props}>
            <MoreVertical size={15} />
          </button>
        {/snippet}
        {#if job.scheduleCron}
          <MenuItem icon={job.enabled ? Pause : Play} onclick={ontogglepause}>
            {job.enabled ? 'Pause schedule' : 'Resume schedule'}
          </MenuItem>
        {/if}
        {#if editHref}<MenuItem icon={Pencil} href={editHref}>Edit</MenuItem>{/if}
        <MenuItem icon={Trash2} danger onclick={ondelete}>Delete</MenuItem>
      </Menu>
    </div>
  </article>
</div>

<style>
  .fit {
    container-type: inline-size;
    width: 100%;
    min-width: 0;
  }
  .card {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(9.5rem, auto) auto;
    align-items: center;
    gap: 1.5rem;
    padding: 1rem;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    transition:
      box-shadow var(--dur-fast),
      transform var(--spring-snap-duration) var(--spring-snap);
  }
  .card:hover {
    box-shadow: var(--shadow-floating);
    transform: translateY(-1px);
  }
  :global(html:is(.motion-reduce, .motion-off)) .card:hover {
    transform: none;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .card:hover {
      transform: none;
    }
  }
  @media (max-width: 860px) {
    .card {
      grid-template-columns: minmax(0, 1fr) auto;
    }
  }
  @container (max-width: 33rem) {
    .card {
      grid-template-columns: minmax(0, 1fr) auto;
    }
  }
  .main {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    min-width: 0;
  }
  .title {
    display: flex;
    align-items: baseline;
    gap: 0.6rem;
    min-width: 0;
  }
  .name,
  .project,
  .description {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name {
    min-width: 0;
    color: var(--text-default);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: 600;
  }
  .name::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    corner-shape: inherit;
  }
  .name:focus-visible {
    outline: none;
  }
  .card:has(.name:focus-visible) {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .project {
    flex-shrink: 100;
    min-width: 0;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .description {
    max-width: 34rem;
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
  }
  .next {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .history,
  .actions {
    position: relative;
  }
  .history {
    display: flex;
    justify-content: flex-end;
  }
  .last {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.25rem;
  }
  .when {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    white-space: nowrap;
  }
  .actions {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }
  .more {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    padding: 0;
    border: none;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--text-muted);
    cursor: pointer;
    transition:
      background-color var(--dur-fast) ease,
      color var(--dur-fast) ease;
  }
  .more:hover {
    background: var(--bg-sunken);
    color: var(--text-default);
  }
  .more:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
</style>
