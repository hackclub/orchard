<script lang="ts">
  import { Field, Textarea } from '@orchardlabs/ui';

  let text = $state('Adds saved addresses to the checkout page.');
</script>

<Field label="Release notes" class="w-full max-w-sm">
  <Textarea bind:value={text} maxlength={140} counter autoGrow />
</Field>
