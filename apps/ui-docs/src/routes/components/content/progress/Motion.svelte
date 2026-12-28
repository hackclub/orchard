<script lang="ts">
  import { Progress } from '@orchardlabs/ui';
  import { Steps } from '$lib/steps.svelte';

  const steps = new Steps([0, 27, 81, 100, 64], 800);

  export const replay = steps.replay;
</script>

<div class="w-full max-w-xs">
  <Progress label="Uploading backup" value={steps.at} showValue working={steps.at < 100} />
</div>
