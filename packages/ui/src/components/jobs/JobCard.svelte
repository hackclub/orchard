<script lang="ts">
  import { CalendarClock, EllipsisVertical, Pause, Pencil, Play, Trash2 } from 'lucide-svelte';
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
    <div class="title">
      <a class="name" {href} {@attach tip(() => job.name)}
        ><span class="words" {@attach shared(`job:${href}`)}>{job.name}</span></a
      >
      {#if job.lastRun}
        <span class="status" {@attach shared(`job-status:${href}`)}>
          <StatusBadge meta={runStatus(job.lastRun.status)} />
        </span>
      {/if}
    </div>

    <div class="about">
      {#if job.description}<p class="description">{job.description}</p>{/if}
      <div class="meta">
        {#if job.projectName}
          <span class="project" {@attach tip(() => job.projectName)}>{job.projectName}</span>
        {/if}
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

    {#if job.recentRuns?.length}
      <div class="history">
        <RunHistoryStrip runs={job.recentRuns} href={runHref} />
      </div>
    {/if}

    <div class="last">
      {#if job.lastRun && active}
        <LiveDuration startedAt={job.lastRun.startedAt} />
      {:else if job.lastRun}
        <span class="when">{timeAgo(job.lastRun.finishedAt ?? job.lastRun.createdAt)}</span>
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
    display: grid;
    grid-template-areas:
      'title history last actions'
      'about history last actions';
    grid-template-columns: minmax(0, 1fr) auto minmax(5rem, auto) auto;
    align-items: center;
    gap: var(--gap-hint) var(--gap-group);
    padding: var(--card-pad);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--depth-sheen), var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .card:has(.name:focus-visible) {
    --_scale: min(var(--lift-scale), var(--lift-cap, 2));
    --_rise: var(--lift-rise);
    --_shadow: 1;
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .card:has(.name:active) {
    --_scale: var(--press-scale);
    --_rise: 0px;
    --_shadow: 0;
    --_time: var(--spring-press-duration);
    --_curve: var(--spring-press);
  }
  .title {
    display: flex;
    grid-area: title;
    align-items: center;
    gap: var(--gap-related);
    min-width: 0;
  }
  .about {
    display: flex;
    flex-direction: column;
    grid-area: about;
    gap: var(--gap-related);
    min-width: 0;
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
    color: var(--text-default);
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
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
    max-width: 100%;
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  .description {
    max-width: 34rem;
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--gap-hint) var(--gap-row);
  }
  .next {
    display: inline-flex;
    align-items: center;
    gap: var(--gap-hint);
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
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
    grid-area: last;
    justify-content: flex-end;
    font-variant-numeric: tabular-nums;
  }
  .status {
    display: inline-flex;
    flex-shrink: 0;
  }
  .when {
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    white-space: nowrap;
  }
  .actions {
    display: flex;
    grid-area: actions;
    align-items: center;
    gap: var(--gap-hint);
  }
  .card--linked .history {
    max-width: 15rem;
  }
  @container (max-width: 53rem) {
    .card {
      grid-template-areas:
        'title actions'
        'about about'
        'history last';
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--card-pad);
    }
    .actions {
      margin-block: calc((var(--lh-headline) - var(--control-sm)) / 2);
    }
    .history {
      justify-self: start;
      max-width: 100%;
    }
    .card:not(:has(.history)) {
      grid-template-areas:
        'title actions'
        'about about'
        'last last';
    }
    .card:not(:has(.history)) .last {
      justify-content: flex-start;
    }
    @container (max-width: 24rem) {
      .card {
        grid-template-areas:
          'title title'
          'about about'
          'history history'
          'last actions';
      }
      .card:not(:has(.history)) {
        grid-template-areas:
          'title title'
          'about about'
          'last actions';
      }
      .last {
        justify-content: flex-start;
      }
      .actions {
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
