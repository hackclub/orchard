<script lang="ts">
  import { setContext } from 'svelte';
  import Dashboard from '../../routes/examples/dashboard/+page.svelte';
  import Databases from '../../routes/examples/databases/+page.svelte';
  import Settings from '../../routes/examples/settings/+page.svelte';

  setContext('embedded', true);

  const screens = [
    {
      href: '/examples/dashboard',
      title: 'Apps',
      body: 'Sort the table, open an app, create one.',
      view: Dashboard
    },
    {
      href: '/examples/databases',
      title: 'Databases',
      body: 'Tabs, row menus and a delete that asks first.',
      view: Databases
    },
    {
      href: '/examples/settings',
      title: 'Settings',
      body: 'Fields that check what you type, roles and toggles.',
      view: Settings
    }
  ];
  let chosen = $state(0);
  const Screen = $derived(screens[chosen].view);

  function stay(node: HTMLElement) {
    const swap = (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      const href = (event.target as Element).closest('a')?.getAttribute('href');
      const index = screens.findIndex((screen) => screen.href === href);
      if (index === -1) return;
      event.preventDefault();
      chosen = index;
    };
    node.addEventListener('click', swap);
    return () => node.removeEventListener('click', swap);
  }
</script>

<div class="grid grid-cols-1 gap-4">
  <div class="grid gap-2 md:grid-cols-3 md:gap-4" role="group" aria-label="Example screen">
    {#each screens as screen, i (screen.href)}
      <button type="button" class="choice" aria-pressed={chosen === i} onclick={() => (chosen = i)}>
        <span class="text-title-3 font-medium">{screen.title}</span>
        <span class="text-body text-fg">{screen.body}</span>
      </button>
    {/each}
  </div>
  <div class="frame" {@attach stay}><Screen /></div>
</div>

<style>
  .choice {
    display: grid;
    align-content: start;
    gap: 0.25rem;
    padding: 1rem 1.25rem;
    border: 0;
    border-radius: 0.875rem;
    background: none;
    color: var(--brand-ink);
    text-align: left;
    cursor: pointer;
    transition: background-color var(--dur-fast) var(--ease-out);
  }
  .choice:hover {
    background: color-mix(in oklab, var(--bg-surface) 50%, transparent);
  }
  .choice[aria-pressed='true'] {
    background: var(--bg-surface);
  }
  .choice:focus-visible {
    outline: 2px solid var(--brand-ink);
    outline-offset: 2px;
  }
  .frame {
    min-width: 0;
    height: 42rem;
    overflow: hidden auto;
    border: 4px solid var(--brand);
    border-radius: 1.125rem;
    background: var(--bg-app);
    scrollbar-width: thin;
  }
  .frame :global(.tr--head) {
    background: none;
    backdrop-filter: none;
  }
</style>
