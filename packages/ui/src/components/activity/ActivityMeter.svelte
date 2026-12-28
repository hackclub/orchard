<script lang="ts">
  import Track from '../content/Track.svelte';
  import { phaseColor } from './phase';
  import type { PhaseTone } from './types';

  let { value = undefined, tone = 'blue' }: { value?: number; tone?: PhaseTone } = $props();
</script>

<span class="meter" aria-hidden="true">
  <Track value={value ?? null} color={phaseColor(tone)} working />
</span>

<style>
  .meter {
    display: block;
    flex-shrink: 0;
    width: 2rem;
  }
</style>
