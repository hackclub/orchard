<script lang="ts">
  import { Slider } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const replicas = $derived([3, 6, 1][turn % 3]);
</script>

<div class="w-full max-w-60">
  <Slider label="Replicas" value={replicas} min={1} max={7} ticks showValue />
</div>
