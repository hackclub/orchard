<script lang="ts">
  import { Tabs } from '@orchardlabs/ui';
</script>

<Tabs
  label="Sections"
  value="site"
  tabs={[
    { id: 'site', label: 'Site' },
    { id: 'events', label: 'Events', count: 4 }
  ]}
/>
