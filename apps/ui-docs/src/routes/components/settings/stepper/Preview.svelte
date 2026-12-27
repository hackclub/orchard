<script lang="ts">
  import { Stepper } from '@orchardlabs/ui';

  let replicas = $state(3);
</script>

<Stepper label="Replicas" bind:value={replicas} max={10} suffix="replicas" />
