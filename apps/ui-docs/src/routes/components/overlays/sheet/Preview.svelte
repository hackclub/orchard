<script lang="ts">
  import { Button, Field, Input, Sheet, ToggleRow } from '@orchardlabs/ui';

  let open = $state(false);
  let replicas = $state('2');
  let sleep = $state(true);
</script>

<Button onclick={() => (open = true)}>Edit service</Button>

<Sheet bind:open title="Edit service" description="Changes apply on the next deployment.">
  <div class="grid gap-(--gap-field)">
    <Field label="Replicas"><Input bind:value={replicas} inputmode="numeric" /></Field>
    <ToggleRow bind:checked={sleep} label="Sleep when idle" />
  </div>
  {#snippet footer()}
    <Button onclick={() => (open = false)}>Cancel</Button>
    <Button variant="primary" onclick={() => (open = false)}>Save service</Button>
  {/snippet}
</Sheet>
