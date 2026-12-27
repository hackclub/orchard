<script lang="ts">
  import { Button, Field, Input } from '@orchardlabs/ui';
  import { UserPlus } from 'lucide-svelte';
  import Panel from '$lib/Panel.svelte';
</script>

<div class="grid w-full justify-items-center gap-2">
  <Button size="sm" icon={UserPlus}>Invite</Button>
  <Panel width="15rem">
    <Field label="Email"><Input placeholder="ada@example.com" /></Field>
  </Panel>
</div>
