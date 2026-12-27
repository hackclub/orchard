<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { page } from '$app/state';
  import { afterNavigate } from '$app/navigation';
  import { Button, IconButton, Sheet } from '@orchardlabs/ui';
  import { Menu, Moon, Search as SearchIcon, Sun } from 'lucide-svelte';
  import AccentPicker from '$lib/AccentPicker.svelte';
  import Search from '$lib/Search.svelte';
  import { componentGroups, screens } from '$lib/nav';
  import { capsOf } from '$lib/shortcut';
  import { chromeCss, theme } from '$lib/theme.svelte';

  let { children } = $props();

  const compact = new MediaQuery('width < 48rem');
  const cramped = new MediaQuery('width < 80rem');
  let navOpen = $state(false);
  let searchOpen = $state(false);
  let scrollY = $state(0);
  let searchKeys = $state('⌘K');

  const path = $derived(page.url.pathname);
  const screen = $derived(path.startsWith('/screens/'));
  const narrow = $derived(screen ? cramped.current : compact.current);
  const sections = [
    {
      id: 'foundations',
      title: 'Foundations',
      items: [
        { href: '/', title: 'Introduction' },
        { href: '/rules', title: 'Rules' },
        { href: '/patterns', title: 'Patterns' },
        { href: '/motion', title: 'Motion' },
        { href: '/tokens', title: 'Tokens' }
      ]
    },
    { id: 'screens', title: 'Screens', items: screens },
    { id: 'all', title: 'Components', items: [{ href: '/components', title: 'All components' }] },
    ...componentGroups
  ];

  onMount(() => {
    theme.init();
    searchKeys = capsOf('mod+k');
    document.documentElement.dataset.ready = '';
  });

  afterNavigate(() => {
    navOpen = false;
  });

  $effect(() => {
    if (!narrow) navOpen = false;
  });

  const reveal = (nav: HTMLElement) => {
    const frame = requestAnimationFrame(() => {
      const link = nav.querySelector<HTMLElement>('[aria-current=page]');
      const scroller = nav.closest<HTMLElement>('[data-nav-scroll], [data-sheet-body]');
      if (!link || !scroller) return;
      const top = link.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      if (top > scroller.clientHeight - 64) scroller.scrollTop += top - scroller.clientHeight / 2;
    });
    return () => cancelAnimationFrame(frame);
  };
</script>

<svelte:head>
  {@html `<style>${chromeCss}</style>`}
</svelte:head>

<svelte:window bind:scrollY />

{#snippet home()}
  <a
    href="/"
    class="home"
    aria-label="Orchard Design System home"
    title="Orchard Design System home"
  >
    <img src="/favicon.svg" alt="" width="24" height="24" class="rounded-control-sm" />
    Orchard
  </a>
{/snippet}

{#snippet nav()}
  <nav aria-label="Documentation" class="grid gap-7" {@attach reveal}>
    {#each sections as section (section.id)}
      <div>
        {#if section.title}<h2 class="group-title">{section.title}</h2>{/if}
        <ul class="grid gap-1">
          {#each section.items as item (item.href)}
            <li>
              <a href={item.href} class="row" aria-current={path === item.href ? 'page' : undefined}
                >{item.title}</a
              >
            </li>
          {/each}
        </ul>
      </div>
    {/each}
  </nav>
{/snippet}

<div class="outer text-fg" class:outer--screen={screen}>
  <header class="touch-hit" data-scrolled={scrollY > 4 || undefined}>
    <div class="brand">
      <span class="-ml-2 flex {screen ? 'xl:hidden' : 'md:hidden'}">
        <IconButton
          icon={Menu}
          label="Open navigation"
          aria-expanded={navOpen}
          onclick={() => (navOpen = true)}
        />
      </span>
      {@render home()}
    </div>
    <div class="tools">
      <span class="search hidden w-56 md:block">
        <Button
          shortcut={searchKeys}
          aria-label="Search components"
          style="width: 100%"
          onclick={() => (searchOpen = true)}>Search</Button
        >
      </span>
      <div class="ml-auto flex items-center gap-2 pointer-coarse:gap-3">
        <span class="contents md:hidden">
          <IconButton
            icon={SearchIcon}
            label="Search components"
            onclick={() => (searchOpen = true)}
          />
        </span>
        <AccentPicker />
        <IconButton
          icon={theme.dark ? Sun : Moon}
          label={theme.dark ? 'Switch to light theme' : 'Switch to dark theme'}
          data-testid="scheme-toggle"
          onclick={() => theme.toggleScheme()}
        />
      </div>
    </div>
  </header>

  <div
    class={screen
      ? 'xl:grid xl:grid-cols-[15rem_minmax(0,1fr)]'
      : 'md:grid md:grid-cols-[15rem_minmax(0,1fr)]'}
  >
    <aside class="hidden {screen ? 'xl:block' : 'md:block'}">
      <div class="rail h-full overflow-y-auto px-3 pt-6 pb-12" data-nav-scroll>
        {@render nav()}
      </div>
    </aside>
    {#if screen}
      <div class="min-w-0">{@render children()}</div>
    {:else}
      <main class="min-w-0 pb-24">{@render children()}</main>
    {/if}
  </div>
</div>

<Sheet bind:open={navOpen} title="Orchard Design System" side="left" size="sm">
  <div class="touch grid gap-5">
    {@render nav()}
  </div>
</Sheet>

<Search bind:open={searchOpen} />

<style>
  .outer {
    max-width: 80rem;
    margin-inline: auto;
  }
  .outer--screen {
    max-width: none;
  }
  header {
    position: sticky;
    top: 0;
    z-index: 30;
    display: flex;
    height: 3.5rem;
    border-bottom: 1px solid var(--border-default);
    background: var(--page);
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0 1rem;
  }
  .tools {
    display: flex;
    flex: 1;
    align-items: center;
    padding-right: 1rem;
  }
  aside {
    position: sticky;
    top: 3.5rem;
    height: calc(100dvh - 3.5rem);
    border-right: 1px solid var(--border-default);
  }
  @media (width >= 48rem) {
    .brand {
      width: 15rem;
      padding: 0 1.25rem;
      border-right: 1px solid var(--border-default);
    }
    .tools {
      padding: 0 1rem;
    }
  }
  @media (width >= 80rem) {
    .outer:not(.outer--screen) {
      border-inline: 1px solid var(--border-default);
    }
  }
  .home {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    color: var(--text-default);
    font-size: var(--text-headline);
    font-weight: var(--weight-semibold);
    letter-spacing: -0.015em;
    text-decoration: none;
    white-space: nowrap;
  }
  .search :global(.label) {
    flex: 1;
    text-align: left;
    color: var(--text-muted);
    font-weight: var(--weight-regular);
  }
  .row {
    display: flex;
    align-items: center;
    width: 100%;
    height: var(--nav-row-h, 2rem);
    padding: 0 0.625rem;
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    color: var(--text-muted);
    font-size: var(--text-body);
    font-weight: var(--weight-regular);
    text-decoration: none;
  }
  .row:hover,
  .row[aria-current] {
    background: var(--bg-active);
    color: var(--text-default);
  }
  .row:focus-visible {
    outline-offset: -2px;
  }
  .touch {
    --nav-row-h: 3rem;
  }
  .touch .row {
    width: 100%;
    font-size: var(--text-body);
  }
  .group-title {
    margin: 0 0 0.5rem;
    padding: 0 0.625rem;
    color: var(--text-default);
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
    line-height: var(--lh-callout);
  }
  .rail {
    scrollbar-width: none;
    mask-image: linear-gradient(transparent, black 0.5rem, black calc(100% - 3rem), transparent);
  }
</style>
