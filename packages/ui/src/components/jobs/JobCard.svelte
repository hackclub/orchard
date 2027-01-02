<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { CalendarClock, EllipsisVertical, Pause, Pencil, Play, Trash2 } from '@lucide/svelte';
  import { lift, shared } from '../../motion/index';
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
  import { tip } from '../overlays/tip.svelte';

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
  <article
    class="card"
    data-surface="card"
    class:card--linked={!!runHref && !!job.recentRuns?.length}
    aria-label={job.name}
    {@attach lift('card')}
  >
    <div class="main">
      <div class="title">
        <a class="name" {href} {@attach tip(() => job.name)}
          ><span class="words" {@attach shared(`job:${href}`)}>{job.name}</span></a
        >
        {#if job.projectName}
          <span class="project" {@attach tip(() => job.projectName)}>{job.projectName}</span>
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
          <span class="next"><Icon icon={CalendarClock} text="micro" />next {next}</span>
        {/if}
      </div>
    </div>

    {#if job.recentRuns?.length}
      <div class="history">
        <RunHistoryStrip runs={job.recentRuns} href={runHref} />
      </div>
    {/if}

    <div class="last">
      {#if job.lastRun}
        <span class="status" {@attach shared(`job-status:${href}`)}>
          <StatusBadge meta={runStatus(job.lastRun.status)} />
        </span>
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
      <Button variant="ghost" size="sm" icon={Play} loading={starting} onclick={onrun}>Run</Button>
      <Menu label="Actions for {job.name}">
        {#snippet trigger(props)}
          <Button
            {...props}
            variant="ghost"
            size="sm"
            icon={EllipsisVertical}
            label="Actions for {job.name}"
          />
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
    grid-template-areas: 'main history last actions';
    grid-template-columns: minmax(0, 1fr) auto minmax(9.5rem, auto) auto;
    align-items: center;
    gap: var(--space-6);
    padding: var(--space-4);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .card:has(.name:focus-visible) {
    --_scale: min(var(--lift-scale), var(--lift-cap, 2));
    --_shadow: 1;
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .card:has(.name:active) {
    --_scale: var(--press-scale);
    --_shadow: 0;
    --_time: var(--spring-press-duration);
    --_curve: var(--spring-press);
  }
  .main {
    display: flex;
    flex-direction: column;
    grid-area: main;
    gap: var(--space-1);
    min-width: 0;
  }
  .title {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-6) var(--space-2);
    min-width: 0;
    height: var(--lh-body);
    overflow-y: clip;
  }
  .words,
  .project,
  .description {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .words {
    display: block;
  }
  .name {
    min-width: 0;
    max-width: 100%;
    color: var(--text-default);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-semibold);
    text-decoration: none;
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
  .project {
    flex: 1 0 6rem;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .description {
    max-width: 34rem;
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
  }
  .next {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .project,
  .meta > :global(.schedule),
  .history,
  .actions {
    position: relative;
  }
  .history {
    display: flex;
    grid-area: history;
    min-width: 0;
    justify-content: flex-end;
  }
  .last {
    display: flex;
    flex-direction: column;
    grid-area: last;
    align-items: flex-end;
    gap: var(--space-1);
    font-variant-numeric: tabular-nums;
  }
  .status {
    display: inline-flex;
    flex-shrink: 0;
  }
  .when {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    white-space: nowrap;
  }
  .actions {
    display: flex;
    grid-area: actions;
    align-items: center;
    gap: var(--space-1);
  }
  .card--linked .history {
    max-width: 15rem;
  }
  .history :global(.strip--brief:not(.strip--linked) li:nth-last-child(n + 4)) {
    display: block;
  }
  @container (max-width: 40rem) {
    .card {
      grid-template-areas:
        'main actions'
        'history last';
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--space-3);
    }
    .actions {
      align-self: start;
      margin-block: calc((var(--lh-body) - var(--control-sm)) / 2);
    }
    .history {
      justify-self: start;
      max-width: 100%;
    }
    .card:not(:has(.history)) {
      grid-template-areas:
        'main actions'
        'last last';
    }
    .card:not(:has(.history)) .last {
      align-items: flex-start;
    }
    @container (max-width: 24rem) {
      .card {
        grid-template-areas:
          'main main'
          'history history'
          'last actions';
      }
      .card:not(:has(.history)) {
        grid-template-areas:
          'main main'
          'last actions';
      }
      .last {
        align-items: flex-start;
      }
      .actions {
        align-self: center;
        margin-block: 0;
      }
    }
    @media (pointer: coarse) {
      .card--linked .history {
        margin-block: var(--space-2);
      }
    }
  }
</style>
