<script lang="ts">
  import { Alert } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();
</script>

<div class="w-full max-w-lg">
  {#key turn}
    <Alert tone="warning" title="Payment failed">The card ending in 4242 was declined.</Alert>
  {/key}
</div>
