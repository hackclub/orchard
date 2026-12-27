<script lang="ts">
  import { Slider } from '@orchardlabs/ui';

  let replicas = $state(3);
</script>

<div class="w-full max-w-60">
  <Slider label="Replicas" bind:value={replicas} min={1} max={7} ticks showValue />
</div>
