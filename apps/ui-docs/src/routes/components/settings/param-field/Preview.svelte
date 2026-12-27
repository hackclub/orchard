<script lang="ts">
  import { ParamField, type ParamDef } from '@orchardlabs/ui';

  const param: ParamDef = {
    name: 'server',
    displayName: 'Server',
    type: 'select',
    options: ['Paper', 'Vanilla', 'Fabric'].map((label) => ({ label, value: label }))
  };
  let value = $state('Paper');
</script>

<div class="w-full max-w-64"><ParamField {param} bind:value /></div>
