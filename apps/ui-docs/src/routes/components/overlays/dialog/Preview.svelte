<script lang="ts">
  import { Button, Dialog, Field, Input } from '@orchardlabs/ui';

  let open = $state(false);
  let name = $state('riverside');
</script>

<Button onclick={() => (open = true)}>Edit project</Button>

<Dialog bind:open title="Edit project" description="The address stays the same." size="sm">
  <Field label="Name">
    <Input bind:value={name} />
  </Field>
  {#snippet footer()}
    <Button onclick={() => (open = false)}>Cancel</Button>
    <Button variant="primary" onclick={() => (open = false)}>Save project</Button>
  {/snippet}
</Dialog>
