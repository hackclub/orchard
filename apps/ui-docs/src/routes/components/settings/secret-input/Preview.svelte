<script lang="ts">
  import { Field, SecretInput } from '@orchardlabs/ui';

  let value = $state('demo-value-1234');
</script>

<div class="w-full max-w-64"><Field label="API key"><SecretInput bind:value /></Field></div>
