<script lang="ts">
  import { FeatureHero } from '@orchardlabs/ui';
  import { features } from '../demo';

  let { turn }: { turn: number } = $props();

  const index = $derived(turn % features.length);
</script>

<div class="w-full"><FeatureHero items={features} {index} interval={0} action="Deploy" /></div>
