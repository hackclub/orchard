<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { Check, CircleAlert } from '@lucide/svelte';
  import ProgressTrack from '../content/ProgressTrack.svelte';
  import { morphing } from '../../motion/index';
  import { phaseColor, phaseTone } from './phase';
  import type { LiveActivity, PhaseTone } from './types';

  let {
    value = undefined,
    tone = 'blue',
    status = 'running',
    unknown = 'pulse'
  }: {
    value?: number;
    tone?: PhaseTone;
    status?: LiveActivity['status'];
    unknown?: 'pulse' | 'spin';
  } = $props();
</script>

<span class="meter meter--{status}">
  {#if status === 'running' && value == null && unknown === 'pulse'}
    <span class="mark" in:morphing out:morphing
      ><span class="pulse" style:--phase={phaseColor(tone)} data-motion="progress"></span></span
    >
  {:else if status === 'running'}
    <span class="mark" in:morphing out:morphing
      ><ProgressTrack shape="ring" value={value ?? null} tone={phaseTone(tone)} /></span
    >
  {:else if status === 'success'}
    <span class="mark" in:morphing out:morphing
      ><Icon icon={Check} size={14} weight="semibold" /></span
    >
  {:else}
    <span class="mark" in:morphing out:morphing
      ><Icon icon={CircleAlert} size={14} weight="semibold" /></span
    >
  {/if}
</span>

<style>
  .meter {
    display: grid;
    flex-shrink: 0;
    width: 1rem;
    height: 1rem;
    color: var(--status-success);
  }
  .meter--error {
    color: var(--status-error);
  }
  .mark {
    display: grid;
    grid-area: 1 / 1;
    place-items: center;
  }
  .pulse {
    width: var(--space-2);
    height: var(--space-2);
    border-radius: 50%;
    background: var(--phase);
  }
  @media (prefers-reduced-motion: no-preference) {
    .pulse {
      animation: breathe 1.6s ease-in-out infinite;
    }
  }
  @keyframes breathe {
    50% {
      opacity: 0.45;
    }
  }
</style>
