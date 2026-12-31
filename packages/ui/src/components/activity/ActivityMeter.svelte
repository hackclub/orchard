<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { Check, CircleAlert } from '@lucide/svelte';
  import ProgressTrack from '../content/ProgressTrack.svelte';
  import { morphing } from '../../motion/index';
  import { phaseTone } from './phase';
  import type { LiveActivity, PhaseTone } from './types';

  let {
    value = undefined,
    tone = 'blue',
    status = 'running'
  }: { value?: number; tone?: PhaseTone; status?: LiveActivity['status'] } = $props();
</script>

<span class="meter meter--{status}">
  {#if status === 'running'}
    <span class="mark" in:morphing out:morphing
      ><ProgressTrack shape="ring" value={value ?? null} tone={phaseTone(tone)} /></span
    >
  {:else if status === 'success'}
    <span class="mark" in:morphing out:morphing
      ><Icon icon={Check} text="body" weight="semibold" /></span
    >
  {:else}
    <span class="mark" in:morphing out:morphing
      ><Icon icon={CircleAlert} text="body" weight="medium" /></span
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
</style>
