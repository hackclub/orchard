<script lang="ts">
  import { Button, FormActions } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const saving = $derived(turn % 2 === 1);
</script>

<div class="w-full max-w-72">
  <FormActions hint={saving ? 'Unsaved changes' : undefined}>
    <Button variant="ghost">Cancel</Button>
    <Button variant="primary" loading={saving}>Save changes</Button>
  </FormActions>
</div>
