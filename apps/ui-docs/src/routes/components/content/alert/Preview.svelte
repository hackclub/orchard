<script lang="ts">
  import { Alert, Button } from '@orchardlabs/ui';
</script>

<div class="w-full max-w-lg">
  <Alert tone="warning" title="Payment failed">
    The card ending in 4242 was declined.
    {#snippet actions()}<Button size="sm">Update card</Button>{/snippet}
  </Alert>
</div>
