<script lang="ts">
  import { Button, ConfirmDialog } from '@orchardlabs/ui';

  let open = $state(false);
</script>

<Button variant="danger" onclick={() => (open = true)}>Delete database</Button>

<ConfirmDialog
  bind:open
  title="Delete orders-primary"
  description="Its 4.2 GB of data and every backup are removed."
  confirmLabel="Delete database"
/>
