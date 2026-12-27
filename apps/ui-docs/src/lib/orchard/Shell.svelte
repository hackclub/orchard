<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, NavItem, Sheet, Sidebar } from '@orchardlabs/ui';
  import { resolveTheme, themeVars } from '@orchardlabs/ui/tokens';
  import { theme } from '$lib/theme.svelte';
  import { Box, Layers, Menu, Sprout } from 'lucide-svelte';

  let {
    page,
    collapsed = $bindable(false),
    children
  }: {
    page: string;
    collapsed?: boolean;
    children: Snippet;
  } = $props();

  let menuOpen = $state(false);

  const scheme = $derived(theme.dark ? 'dark' : 'light');
  const colors = $derived(
    Object.entries(
      themeVars(
        resolveTheme({
          refined: theme.refined,
          ...(theme.hue === null ? {} : { accent: { hue: theme.hue } })
        }),
        scheme
      )
    )
      .map(([name, value]) => `${name}:${value}`)
      .join(';')
  );

  const items = $derived(
    [
      { label: 'Your apps', href: '/screens/your-apps', icon: Sprout },
      { label: 'terra', href: '/screens/project', icon: Layers },
      { label: 'terra-client', href: '/screens/app', icon: Box }
    ].map((item) => ({ ...item, active: item.label === page }))
  );
</script>

<div class="@container h-full min-w-0" data-scheme={scheme} style={colors}>
  <div class="shell">
    <div class="side">
      <Sidebar
        label="Example"
        org={{ name: 'Hack Club', plan: 'Enterprise', avatar: '/favicon.svg' }}
        user={{ handle: 'kai' }}
        sections={[{ label: 'Platform', items }]}
        bind:collapsed
      />
    </div>
    <div class="flex min-w-0 flex-1 flex-col">
      <div class="menu flex items-center justify-between gap-3 px-4 pt-3">
        <span class="flex min-w-0 items-center gap-2 text-body font-semibold">
          <img src="/favicon.svg" alt="" width="24" height="24" class="rounded-control-sm" />
          Hack Club
        </span>
        <Button
          variant="ghost"
          icon={Menu}
          aria-haspopup="dialog"
          onclick={() => (menuOpen = true)}
        >
          Menu
        </Button>
      </div>
      <div class="content flex min-w-0 flex-1 flex-col gap-6">{@render children()}</div>
    </div>
  </div>
</div>

<Sheet bind:open={menuOpen} title="Hack Club" side="left" size="sm">
  <nav aria-label="Example" class="flex flex-col gap-1">
    {#each items as item (item.href)}
      <NavItem {...item} onclick={() => (menuOpen = false)} />
    {/each}
  </nav>
</Sheet>

<style>
  .shell {
    display: flex;
    min-height: 100%;
    background: var(--bg-app);
    color: var(--text-default);
  }
  .side {
    display: none;
    position: sticky;
    top: 0;
    flex-shrink: 0;
    align-self: flex-start;
    box-sizing: border-box;
    height: var(--screen-h);
    padding: 0.625rem 0 0.625rem 0.625rem;
  }
  .side :global(nav.bar) {
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--material-chrome-bg);
    box-shadow:
      inset 0 0 0 0.5px var(--material-chrome-edge),
      0 1px 2px color-mix(in oklab, var(--neutral-10) 5%, transparent),
      0 16px 40px -16px color-mix(in oklab, var(--neutral-10) 20%, transparent);
  }
  .side :global(.items) {
    background: none;
  }
  .side :global(.marker) {
    display: none;
  }
  .content {
    padding: 1rem;
  }
  @container (width >= 48rem) {
    .side {
      display: block;
    }
    .menu {
      display: none;
    }
    .content {
      padding: 1.5rem 1.5rem 2rem;
    }
  }
</style>
