<script lang="ts">
  import { EnvVarEditor, type EnvVarEditorRow } from '@orchardlabs/ui';

  let rows = $state<EnvVarEditorRow[]>([
    { key: 'PORT', value: '8080' },
    { key: 'KEY', value: 'demo-token' }
  ]);
</script>

<div class="w-full"><EnvVarEditor bind:rows /></div>
