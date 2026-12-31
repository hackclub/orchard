<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { Check, Minus, X } from '@lucide/svelte';
  import { runStatus } from '../content/status';
  import { appear } from '../settings/motion.svelte';
  import type { JobRunStatus } from './types';

  let { status = null, number }: { status?: JobRunStatus | null; number: number } = $props();

  const MARK = 22 * 0.55;

  const kind = $derived.by(() => {
    if (!status || status === 'pending') return 'pending';
    if (status === 'running' || status === 'succeeded') return status;
    if (status === 'skipped' || status === 'canceled') return 'skipped';
    return 'failed';
  });
</script>

<span
  class="state state--{kind}"
  role="img"
  aria-label={status ? runStatus(status).label : `Step ${number}`}
>
  {#if kind === 'pending' || kind === 'running'}
    <span class="mark number" transition:appear>{number}</span>
  {/if}
  {#if kind === 'running'}<span class="spin" data-motion="progress" transition:appear></span>{/if}
  {#if kind === 'succeeded'}
    <span class="mark" transition:appear><Icon icon={Check} size={MARK} weight="display" /></span>
  {/if}
  {#if kind === 'failed'}
    <span class="mark" transition:appear><Icon icon={X} size={MARK} weight="display" /></span>
  {/if}
  {#if kind === 'skipped'}
    <span class="mark" transition:appear><Icon icon={Minus} size={MARK} weight="display" /></span>
  {/if}
</span>

<style>
  .state {
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    border: 1.5px solid var(--border-default);
    border-radius: 50%;
    transition:
      background-color var(--fade-color) var(--curve-out),
      border-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out);
  }
  .state--pending {
    background: var(--bg-surface);
    color: var(--text-muted);
  }
  .state--running {
    border-color: color-mix(in srgb, var(--job-live) 25%, var(--border-default));
    background: color-mix(in srgb, var(--job-live) 8%, var(--bg-surface));
    color: var(--text-default);
  }
  .state--succeeded {
    border-color: color-mix(in srgb, var(--job-done) 35%, var(--border-default));
    background: color-mix(in srgb, var(--job-done) 14%, var(--bg-surface));
    color: var(--job-done-ink);
  }
  .state--failed {
    border-color: color-mix(in srgb, var(--status-error) 35%, var(--border-default));
    background: color-mix(in srgb, var(--status-error) 10%, var(--bg-surface));
    color: var(--status-error);
  }
  .state--skipped {
    border-style: dashed;
    background: var(--bg-sunken);
    color: var(--text-muted);
  }
  .mark {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
  }
  .number {
    font-size: var(--text-micro);
    line-height: 1;
    font-weight: var(--weight-semibold);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .spin {
    position: absolute;
    inset: -1.5px;
    width: 22px;
    height: 22px;
    border: 1.5px solid transparent;
    border-top-color: var(--job-live);
    border-radius: 50%;
    animation: spin 0.9s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :global(:where(html:not(.motion-full):not(.motion-reduce))) .spin {
      animation: none;
    }
  }
</style>
