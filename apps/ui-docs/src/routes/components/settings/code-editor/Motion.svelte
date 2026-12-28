<script lang="ts">
  import { CodeEditor } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const VALID = `name: storefront\nreplicas: 3\nhealth:\n  path: /healthz\n  timeout: 5`;
  const bad = $derived(turn % 2 === 1);
</script>

<div class="w-full max-w-72">
  <CodeEditor
    label="orchard.yaml"
    syntax="yaml"
    minHeight="7.5rem"
    value={bad ? VALID.replace('3', 'three') : VALID}
    error={bad}
  />
</div>
