<script lang="ts">
  import { Tabs } from '@orchardlabs/ui';

  let section = $state('people');
</script>

<div class="w-full max-w-lg">
  <Tabs
    label="Team"
    variant="underline"
    bind:value={section}
    tabs={[
      { id: 'people', label: 'People', count: 38 },
      { id: 'pending', label: 'Pending', count: 2 },
      { id: 'access', label: 'Access' }
    ]}
  />
</div>
