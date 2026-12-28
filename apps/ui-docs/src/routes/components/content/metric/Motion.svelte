<script lang="ts">
  import { Metric } from '@orchardlabs/ui';
  import { Steps } from '$lib/steps.svelte';

  const steps = new Steps([1, 2, 0]);

  export const replay = steps.replay;

  const frames = [
    { visitors: '48.2k', change: '+12% this week', ms: 42, gain: '-6 ms this week' },
    { visitors: '51.7k', change: '+20% this week', ms: 39, gain: '-9 ms this week' },
    { visitors: '9.4k', change: '-78% this week', ms: 118, gain: '+70 ms this week' }
  ];
  const now = $derived(frames[steps.at]);
  const tone = $derived(steps.at === 2 ? 'error' : 'success');
</script>

<div class="flex flex-wrap justify-center gap-x-14 gap-y-6">
  <Metric label="Visitors" value={now.visitors} detail={now.change} {tone} />
  <Metric label="Response time" value={now.ms} unit="ms" detail={now.gain} {tone} />
</div>
