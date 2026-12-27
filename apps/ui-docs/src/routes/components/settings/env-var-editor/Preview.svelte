<script lang="ts">
  import { EnvVarEditor, type EnvVarEditorRow } from '@orchardlabs/ui';

  let rows = $state<EnvVarEditorRow[]>([
    { key: 'PORT', value: '8080', secret: false },
    { key: 'API_TOKEN', value: 'demo-token', secret: true }
  ]);
</script>

<div class="w-full"><EnvVarEditor secrets bind:rows /></div>
