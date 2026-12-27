<script lang="ts">
  import { setContext } from 'svelte';
  import { Button, Tabs } from '@orchardlabs/ui';
  import { Maximize2 } from 'lucide-svelte';
  import App from '../../routes/screens/app/+page.svelte';
  import Project from '../../routes/screens/project/+page.svelte';
  import YourApps from '../../routes/screens/your-apps/+page.svelte';

  setContext('embedded', true);

  const screens = [
    { id: '/screens/your-apps', label: 'Your apps', view: YourApps },
    { id: '/screens/project', label: 'Project', view: Project },
    { id: '/screens/app', label: 'App', view: App }
  ];
  let chosen = $state(screens[0].id);
  const Screen = $derived((screens.find(({ id }) => id === chosen) ?? screens[0]).view);

  function stay(node: HTMLElement) {
    const swap = (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      const href = (event.target as Element).closest('a')?.getAttribute('href');
      if (!screens.some(({ id }) => id === href)) return;
      event.preventDefault();
      chosen = href!;
      node.scrollTop = 0;
    };
    node.addEventListener('click', swap);
    return () => node.removeEventListener('click', swap);
  }
</script>

<div class="flex flex-wrap items-center justify-between gap-3">
  <Tabs label="Orchard screens" tabs={screens} bind:value={chosen} />
  <Button icon={Maximize2} href={chosen}>Open screen</Button>
</div>
<div class="stage mt-3" {@attach stay}><Screen /></div>

<style>
  .stage {
    --screen-h: 44rem;
    height: var(--screen-h);
    overflow: hidden auto;
    border-radius: calc(var(--radius-widget) * var(--corner-scale));
    corner-shape: var(--corner);
    box-shadow: var(--shadow-raised);
    scrollbar-width: thin;
  }
</style>
