<script lang="ts">
  import { Field, Input } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const bad = $derived(turn % 2 === 1);
</script>

<Field
  label="Project name"
  hint="Part of the address"
  error={bad ? 'Use lowercase letters, numbers and dashes' : null}
  messageAlign="text"
  required
  class="w-full max-w-xs"
>
  <Input value={bad ? 'My Storefront' : 'storefront'} />
</Field>
