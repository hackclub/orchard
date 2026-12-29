<script lang="ts">
  import Button from '../forms/Button.svelte';
  import Spinner from '../content/Spinner.svelte';
  import { appear, vanish } from './chart-motion.svelte';
  import type { ChartStatus } from './types';

  let {
    status = 'ready',
    empty = undefined,
    onretry = undefined,
    foot = 24
  }: {
    status?: ChartStatus;
    empty?: string;
    onretry?: () => void;
    foot?: number;
  } = $props();
</script>

{#if status === 'loading'}
  <div class="cover loading" role="status" style:--foot="{foot}px" in:appear out:vanish>
    <span class="spoken">Loading</span>
    <span class="lines" aria-hidden="true"
      >{#each [0, 1, 2, 3] as line (line)}<span></span>{/each}</span
    >
    <svg class="shape" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 28C10 28 12 18 22 18S34 27 44 25 58 10 68 12 82 24 100 16V40H0Z" />
    </svg>
  </div>
{:else if status === 'error'}
  <div class="cover middle" role="alert" style:--foot="{foot}px" in:appear out:vanish>
    <span>Couldn't load this chart</span>
    {#if onretry}<Button size="sm" onclick={onretry}>Try again</Button>{/if}
  </div>
{:else if empty}
  <p class="cover middle empty" style:--foot="{foot}px" in:appear out:vanish>{empty}</p>
{/if}
{#if status === 'reconnecting'}
  <span class="chip" data-material="regular" role="status" in:appear out:vanish
    ><Spinner size={12} />Reconnecting</span
  >
{/if}

<style>
  .cover {
    position: absolute;
    inset: 0 0 var(--foot);
    z-index: 1;
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .spoken {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .middle {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--gap-row);
    text-align: center;
  }
  .empty {
    pointer-events: none;
  }
  .lines {
    position: absolute;
    inset: 0.75rem 0 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .lines > span {
    height: 1px;
    background: var(--border-default);
  }
  .shape {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    fill: var(--bg-active);
    animation: wait 1.6s ease-in-out infinite;
  }
  .chip {
    position: absolute;
    top: var(--space-1);
    right: 0;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: var(--gap-hint);
    padding: var(--space-1) var(--space-2);
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    color: var(--material-text);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  @keyframes wait {
    50% {
      opacity: 0.5;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .shape {
      animation: none;
    }
  }
  :global(html.motion-reduce) .shape {
    animation: none;
  }
</style>
