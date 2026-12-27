<script lang="ts">
  import { Field, Input } from '@orchardlabs/ui';

  let name = $state('storefront');
  const error = $derived(
    /^[a-z0-9-]*$/.test(name) ? null : 'Use lowercase letters, numbers and dashes'
  );
</script>

<Field
  label="Project name"
  hint="Part of the address"
  {error}
  messageAlign="text"
  required
  class="w-full max-w-xs"
>
  <Input bind:value={name} />
</Field>
