<script lang="ts">
  import { LoadingBar } from '@orchardlabs/ui';
  import { Steps } from '$lib/steps.svelte';

  const steps = new Steps([0, 1, 3, 5, 7, 3], 800);

  export const replay = steps.replay;
</script>

<div class="w-full max-w-xs">
  <LoadingBar
    delay={0}
    label="Usage this week"
    detail="{steps.at} of 7 days"
    value={steps.at ? steps.at / 7 : null}
  />
</div>
