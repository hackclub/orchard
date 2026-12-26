<script lang="ts">
  import { Tabs } from '@orchardlabs/ui';
  import { FileText, Globe, Settings } from 'lucide-svelte';

  let section = $state('site');
</script>

<Tabs
  label="Service sections"
  bind:value={section}
  tabs={[
    { id: 'site', label: 'Site', icon: Globe },
    { id: 'events', label: 'Events', icon: FileText, count: 4 },
    { id: 'options', label: 'Options', icon: Settings }
  ]}
/>
