<script lang="ts">
  import { Stepper } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const replicas = $derived([3, 10, 1][turn % 3]);
</script>

<Stepper label="Replicas" value={replicas} max={10} suffix="replicas" />
