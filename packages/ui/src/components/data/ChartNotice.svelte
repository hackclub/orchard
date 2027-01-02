<script lang="ts">
  import { ChartLine } from '@lucide/svelte';
  import Bone from '../content/Bone.svelte';
  import EmptyState from '../content/EmptyState.svelte';
  import Spinner from '../content/Spinner.svelte';
  import Icon from '../icons/Icon.svelte';
  import { appear, vanish } from './chart-motion.svelte';
  import { CHART_MASKS, type ChartMask } from './chart-masks';
  import type { ChartStatus } from './types';

  let {
    status = 'ready',
    empty = undefined,
    onretry = undefined,
    foot = 24,
    shape = 'area'
  }: {
    status?: ChartStatus;
    empty?: string;
    onretry?: () => void;
    foot?: number;
    shape?: ChartMask;
  } = $props();
</script>

{#if status === 'loading'}
  <div class="cover loading" role="status" style:--foot="{foot}px" in:appear out:vanish>
    <span class="spoken">Loading</span>
    <span class="lines" aria-hidden="true"
      >{#each [0, 1, 2, 3] as line (line)}<span></span>{/each}</span
    >
    <Bone width="100%" height="100%" radius="0" shape="round" mask={CHART_MASKS[shape]} />
  </div>
{:else if status === 'error'}
  <div class="cover middle" data-overlap-ok style:--foot="{foot}px" in:appear out:vanish>
    <EmptyState size="sm" kind="error" title="Couldn't load this chart" {onretry} />
  </div>
{:else if empty}
  <div class="cover middle empty" data-overlap-ok style:--foot="{foot}px" in:appear out:vanish>
    <EmptyState size="sm" title={empty}>
      {#snippet icon()}<Icon icon={ChartLine} />{/snippet}
    </EmptyState>
  </div>
{/if}
{#if status === 'reconnecting'}
  <span class="chip" data-overlap-ok role="status" in:appear out:vanish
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
    container-type: size;
  }
  .middle :global(.empty) {
    padding-block: 0;
  }
  @container (height < 7.5rem) {
    .middle :global(.empty .icon) {
      display: none;
    }
  }
  .cover.empty {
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
  .chip {
    position: absolute;
    top: var(--space-1);
    left: 50%;
    z-index: 2;
    translate: -50% 0;
    white-space: nowrap;
    display: flex;
    align-items: center;
    gap: var(--gap-hint);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-control-sm);
    corner-shape: var(--corner-capsule);
    background: var(--bg-raised);
    box-shadow: var(--shadow-floating);
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
</style>
