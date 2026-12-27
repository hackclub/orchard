<script lang="ts">
  import { CodeEditor } from '@orchardlabs/ui';

  let value = $state(`name: storefront\nreplicas: 3\nhealth:\n  path: /healthz\n  timeout: 5`);
</script>

<div class="w-full max-w-72">
  <CodeEditor label="orchard.yaml" syntax="yaml" minHeight="7.5rem" bind:value />
</div>
