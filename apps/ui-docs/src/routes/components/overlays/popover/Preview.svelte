<script lang="ts">
  import { Button, Field, Input, Popover } from '@orchardlabs/ui';
  import { UserPlus } from 'lucide-svelte';
</script>

<Popover label="Invite someone" placement="bottom">
  {#snippet trigger(attrs)}
    <Button {...attrs} icon={UserPlus}>Invite someone</Button>
  {/snippet}
  {#snippet children({ close })}
    <div class="grid w-64 gap-3 p-3">
      <Field label="Email"><Input type="email" placeholder="ada@example.com" /></Field>
      <div class="flex justify-end gap-2">
        <Button onclick={close}>Cancel</Button>
        <Button variant="primary" onclick={close}>Send invite</Button>
      </div>
    </div>
  {/snippet}
</Popover>
