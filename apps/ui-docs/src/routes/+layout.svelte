<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { page } from '$app/state';
  import { afterNavigate } from '$app/navigation';
  import { Button, IconButton, Sheet } from '@orchardlabs/ui';
  import { Menu, Moon, Search as SearchIcon, Sparkles, Sun } from 'lucide-svelte';
  import AccentPicker from '$lib/AccentPicker.svelte';
  import Search from '$lib/Search.svelte';
  import { componentGroups, examples, screens } from '$lib/nav';
  import { capsOf } from '$lib/shortcut';
  import { chromeCss, theme } from '$lib/theme.svelte';

  let { children } = $props();

  const narrow = new MediaQuery('width < 48rem');
  let navOpen = $state(false);
  let searchOpen = $state(false);
  let scrollY = $state(0);
  let searchKeys = $state('⌘K');

  const path = $derived(page.url.pathname);
  const wide = $derived(/^\/(screens|examples)\//.test(path));
  const tops = [
    { href: '/rules', title: 'Rules', active: (at: string) => at === '/rules' },
    {
      href: '/#components',
      title: 'Components',
      active: (at: string) => at.startsWith('/components/')
    },
    { href: screens[0].href, title: 'Screens', active: (at: string) => at.startsWith('/screens/') },
    { href: '/tokens', title: 'Tokens', active: (at: string) => at === '/tokens' }
  ];
  const pages = [
    { href: '/', title: 'Overview' },
    { href: '/rules', title: 'Rules' },
    { href: '/tokens', title: 'Tokens' }
  ];
  const sections = [
    { id: 'pages', title: '', items: pages },
    { id: 'screens', title: 'Orchard screens', items: screens },
    ...componentGroups,
    ...(examples.length ? [{ id: 'examples', title: 'Examples', items: examples }] : [])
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
    if (!narrow.current) navOpen = false;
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
  <a href="/" class="home" aria-label="Orchard UI home" title="Orchard UI home">
    <img src="/favicon.svg" alt="" width="24" height="24" class="rounded-control-sm" />
    Orchard UI
  </a>
{/snippet}

{#snippet nav()}
  <nav aria-label="Documentation" class="sections grid gap-5" {@attach reveal}>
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

<header class="touch-hit sticky top-0 z-30 px-4 md:px-6" data-scrolled={scrollY > 4 || undefined}>
  <div class="mx-auto flex h-14 max-w-[88rem] items-center gap-2 pointer-coarse:gap-3">
    <span class="-ml-2 flex md:hidden">
      <IconButton
        icon={Menu}
        label="Open navigation"
        aria-expanded={navOpen}
        onclick={() => (navOpen = true)}
      />
    </span>
    {@render home()}
    <nav aria-label="Main" class="ml-6 hidden gap-5 md:flex">
      {#each tops as top (top.title)}
        <a href={top.href} class="top" aria-current={top.active(path) ? 'true' : undefined}
          >{top.title}</a
        >
      {/each}
    </nav>
    <div class="-mr-2 ml-auto flex items-center gap-2 pointer-coarse:gap-3">
      <span class="search hidden w-44 lg:block">
        <Button
          shortcut={searchKeys}
          aria-label="Search components"
          style="width: 100%"
          onclick={() => (searchOpen = true)}>Search</Button
        >
      </span>
      <span class="contents lg:hidden">
        <IconButton
          icon={SearchIcon}
          label="Search components"
          onclick={() => (searchOpen = true)}
        />
      </span>
      <AccentPicker />
      <span class="hidden md:contents">
        <IconButton
          icon={Sparkles}
          label="Refined look"
          tooltip={theme.refined ? "Switch to Orchard's look" : 'Switch to the refined look'}
          aria-pressed={theme.refined}
          data-testid="refined-toggle"
          onclick={() => theme.toggleRefined()}
        />
      </span>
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
  class="mx-auto max-w-[88rem] text-fg md:grid md:grid-cols-[13rem_minmax(0,1fr)] md:gap-6 md:px-6"
>
  <aside class="sticky top-14 hidden h-[calc(100dvh-3.5rem)] md:block">
    <div class="rail h-full overflow-y-auto pt-8 pb-12" data-nav-scroll>{@render nav()}</div>
  </aside>
  <main class="min-w-0 px-4 pt-8 pb-24 md:px-0 md:pt-10 md:pb-32">
    <div class="mx-auto {wide ? '' : 'max-w-[52rem]'}">{@render children()}</div>
  </main>
</div>

<Sheet bind:open={navOpen} title="Orchard UI" side="left" size="sm">
  <div class="touch grid gap-5">
    {@render nav()}
    <Button icon={Sparkles} size="lg" onclick={() => theme.toggleRefined()}>
      {theme.refined ? "Switch to Orchard's look" : 'Switch to the refined look'}
    </Button>
  </div>
</Sheet>

<Search bind:open={searchOpen} />

<style>
  header {
    border-bottom: 1px solid transparent;
    background: color-mix(in oklab, var(--page) 86%, transparent);
    backdrop-filter: blur(14px) saturate(1.4);
    transition: border-color var(--dur-base) var(--ease-out);
  }
  header[data-scrolled] {
    border-color: var(--border-default);
  }
  header :global([data-testid='refined-toggle'][aria-pressed='true']) {
    background: var(--bg-active);
  }
  .home {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    border-radius: var(--radius-control);
    color: var(--text-default);
    font-size: var(--text-headline);
    font-weight: 650;
    letter-spacing: -0.015em;
    text-decoration: none;
    white-space: nowrap;
  }
  .search :global(.label) {
    flex: 1;
    text-align: left;
    color: var(--text-muted);
    font-weight: 400;
  }
  .top {
    border-radius: var(--radius-floor);
    color: var(--text-muted);
    font-size: var(--text-body);
    font-weight: 550;
    text-decoration: none;
  }
  .top:hover,
  .top[aria-current] {
    color: var(--text-default);
  }
  .row {
    display: flex;
    align-items: center;
    width: fit-content;
    max-width: 100%;
    height: var(--nav-row-h, 1.875rem);
    padding: 0 0.625rem;
    border-radius: var(--radius-control-sm);
    color: var(--text-default);
    font-size: var(--text-callout);
    font-weight: 550;
    text-decoration: none;
  }
  .row:hover,
  .row[aria-current] {
    background: var(--bg-active);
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
    margin: 0 0 0.25rem;
    padding: 0 0.625rem;
    color: var(--text-muted);
    font-size: var(--text-callout);
    font-weight: 500;
    line-height: var(--lh-callout);
  }
  .rail {
    scrollbar-width: none;
    mask-image: linear-gradient(transparent, black 0.5rem, black calc(100% - 3rem), transparent);
  }
</style>
