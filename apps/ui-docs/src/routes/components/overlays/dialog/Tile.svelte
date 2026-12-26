<script lang="ts">
  import { Button, Field, Input } from '@orchardlabs/ui';
  import Panel from '$lib/Panel.svelte';
</script>

<Panel title="Rename project">
  <Field label="Name"><Input value="riverside" /></Field>
  {#snippet footer()}
    <Button size="sm">Cancel</Button>
    <Button size="sm" variant="primary">Save name</Button>
  {/snippet}
</Panel>
