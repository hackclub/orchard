<script lang="ts">
  import { Sidebar } from '@orchardlabs/ui';
  import { Clock, Globe, Settings, Users } from 'lucide-svelte';

  let collapsed = $state(false);
</script>

<div
  class="flex h-[28rem] w-full gap-2 overflow-hidden rounded-card bg-app p-1.5 [--sidebar-radius:calc((var(--radius-card)-0.375rem)*var(--corner-scale))]"
>
  <Sidebar
    label="Preview sidebar"
    org={{ name: 'North Pier', plan: 'Team' }}
    user={{ handle: 'ada' }}
    bind:collapsed
    sections={[
      {
        items: [
          { label: 'Sites', href: '#sites', icon: Globe, active: true },
          { label: 'Schedules', href: '#schedules', icon: Clock, count: 3 },
          { label: 'People', href: '#people', icon: Users },
          { label: 'Preferences', href: '#preferences', icon: Settings }
        ]
      }
    ]}
  />
  <div class="min-w-0 flex-1 bg-app"></div>
</div>
