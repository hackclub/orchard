<script lang="ts">
  import Meter from '../content/Meter.svelte';
  import { appear } from '../data/chart-motion.svelte';
  import { phaseColor } from './phase';
  import type { PhaseTone } from './types';

  let {
    value = undefined,
    tone = 'blue',
    status = 'running'
  }: { value?: number; tone?: PhaseTone; status?: LiveActivity['status'] } = $props();
</script>

<span class="activity-meter" in:appear
  ><Meter shape="ring" {value} color={phaseColor(tone)} settle /></span
>

<style>
  .activity-meter {
    display: block;
    flex-shrink: 0;
  }
</style>
