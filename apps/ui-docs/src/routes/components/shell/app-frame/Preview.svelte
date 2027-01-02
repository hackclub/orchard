<script lang="ts">
  import { AppFrame, Page, Sidebar, type SidebarSection } from '@orchardlabs/ui';
  import { Clock, LayoutGrid, Settings } from 'lucide-svelte';
  import Stage from '../Stage.svelte';

  const sections: SidebarSection[] = [
    {
      items: [
        { label: 'Projects', href: '#projects', icon: LayoutGrid, active: true },
        { label: 'Jobs', href: '#jobs', icon: Clock },
        { label: 'Settings', href: '#settings', icon: Settings }
      ]
    }
  ];
</script>

<Stage framed width={760} height={560} tall={368}>
  <AppFrame>
    {#snippet sidebar()}<Sidebar
        org={{ name: 'North Pier', plan: 'Team' }}
        user={{ handle: 'marlowe' }}
        {sections}
        label="Preview"
      />{/snippet}
    <Page title="Projects"
      ><div class="grid grid-cols-2 gap-4">
        {#each [1, 2, 3, 4] as n (n)}<div
            class="h-28 rounded-card shadow-(--elev-1) bg-surface"
          ></div>{/each}
      </div></Page
    >
  </AppFrame>
</Stage>
