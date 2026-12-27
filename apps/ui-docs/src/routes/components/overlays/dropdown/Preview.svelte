<script lang="ts">
  import { Dropdown } from '@orchardlabs/ui';
  import { Database, Globe, Server } from 'lucide-svelte';

  let kind = $state('site');
</script>

<div class="w-full max-w-xs">
  <Dropdown
    list="control"
    bind:value={kind}
    ariaLabel="Service"
    options={[
      { value: 'site', label: 'Website', description: 'Answers requests', icon: Globe },
      { value: 'process', label: 'Process', description: 'Runs in the background', icon: Server },
      { value: 'data', label: 'Data store', description: 'Keeps your data', icon: Database }
    ]}
  />
</div>
