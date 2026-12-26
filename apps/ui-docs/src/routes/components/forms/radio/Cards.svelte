<script lang="ts">
  import { Radio } from '@orchardlabs/ui';
  import { Clock, Globe, Server } from 'lucide-svelte';

  let service = $state('site');
</script>

<Radio
  label="Service type"
  variant="cards"
  bind:value={service}
  class="w-full"
  options={[
    { value: 'site', label: 'Site', description: 'Answers requests', icon: Globe },
    { value: 'process', label: 'Process', description: 'Runs in the background', icon: Server },
    { value: 'schedule', label: 'Schedule', description: 'Runs on a timer', icon: Clock }
  ]}
/>
