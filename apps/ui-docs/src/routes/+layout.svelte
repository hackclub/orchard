<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { page } from '$app/state';
  import { afterNavigate } from '$app/navigation';
  import { Button, IconButton, NavItem, Sheet } from '@orchardlabs/ui';
  import { Menu, Moon, Search as SearchIcon, Sparkles, Sun } from 'lucide-svelte';
  import AccentPicker from '$lib/AccentPicker.svelte';
  import Search from '$lib/Search.svelte';
  import { componentGroups, examples, placeOf } from '$lib/nav';
  import { capsOf } from '$lib/shortcut';
  import { chromeCss, theme } from '$lib/theme.svelte';

  let { children } = $props();

  const narrow = new MediaQuery('width < 48rem');
  let navOpen = $state(false);
  let searchOpen = $state(false);
  let scrollY = $state(0);
  let searchKeys = $state('⌘K');

  const path = $derived(page.url.pathname);
  const place = $derived(placeOf(path));
  const front = $derived(path === '/');
  const links = [
    { href: '/#components', title: 'Components' },
    { href: '/tokens', title: 'Tokens' },
    ...(examples.length ? [{ href: examples[0].href, title: 'Examples' }] : [])
  ];
  const pages = [
    { href: '/', title: 'Overview' },
    { href: '/tokens', title: 'Tokens' }
  ];
  const sections = [
    { id: 'pages', title: '', items: pages },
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
    <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--text-default)" />
      <path
        fill="var(--bg-app)"
        d="M9 9h6v6H9zM17 9h6v6h-6zM9 17h6v6H9zM20 17a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"
      />
    </svg>
    Orchard UI
  </a>
{/snippet}

{#snippet nav()}
  <nav aria-label="Documentation" class="sections grid gap-5" {@attach reveal}>
    {#each sections as section (section.id)}
      <div>
        {#if section.title}<h2 class="group-title">{section.title}</h2>{/if}
        <ul class="grid">
          {#each section.items as item (item.href)}
            <li><NavItem label={item.title} href={item.href} active={path === item.href} /></li>
          {/each}
        </ul>
      </div>
    {/each}
  </nav>
{/snippet}

<div class="min-h-dvh bg-app text-fg {front ? '' : 'md:grid md:grid-cols-[15.5rem_minmax(0,1fr)]'}">
  <aside class="sticky top-0 hidden h-dvh flex-col border-r border-edge {front ? '' : 'md:flex'}">
    <div class="flex h-14 shrink-0 items-center px-4">{@render home()}</div>
    <div class="search px-3 pb-3">
      <Button
        icon={SearchIcon}
        shortcut={searchKeys}
        aria-label="Search components"
        style="width: 100%; padding-inline: 0.625rem"
        onclick={() => (searchOpen = true)}>Search</Button
      >
    </div>
    <div class="rail min-h-0 flex-1 overflow-y-auto px-3 pt-1 pb-10" data-nav-scroll>
      {@render nav()}
    </div>
  </aside>

  <div class="min-w-0">
    <header
      class="touch-hit sticky top-0 z-30 px-4 md:px-8"
      data-scrolled={scrollY > 4 || undefined}
    >
      <div
        class="mx-auto flex h-14 items-center gap-2 pointer-coarse:gap-3 {front
          ? 'max-w-[80rem]'
          : 'max-w-[66rem]'}"
      >
        <span class="contents md:hidden">
          <span class="-ml-2 flex"
            ><IconButton
              icon={Menu}
              label="Open navigation"
              aria-expanded={navOpen}
              onclick={() => (navOpen = true)}
            /></span
          >
          {@render home()}
        </span>
        {#if front}
          <span class="hidden md:contents">
            {@render home()}
            <nav aria-label="Main" class="ml-6 flex gap-1">
              {#each links as link (link.href)}
                <Button variant="ghost" href={link.href}>{link.title}</Button>
              {/each}
            </nav>
          </span>
        {/if}
        {#if place.group && place.current}
          <p class="hidden items-center gap-2 text-callout text-muted md:flex">
            {place.group.title}
            <span class="text-faint" aria-hidden="true">/</span>
            <span class="text-fg">{place.current.title}</span>
          </p>
        {/if}
        <div class="-mr-2 ml-auto flex items-center gap-2 pointer-coarse:gap-3">
          <span class="contents {front ? '' : 'md:hidden'}">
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

    {#if front}
      <main>{@render children()}</main>
    {:else}
      <main class="px-4 pt-6 pb-20 md:px-8 md:pt-10 md:pb-28">
        <div class="mx-auto max-w-[66rem]">{@render children()}</div>
      </main>
    {/if}
  </div>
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
    background: color-mix(in oklab, var(--bg-app) 82%, transparent);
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
  aside {
    --nav-row-h: 2rem;
  }
  .touch {
    --nav-row-h: 3rem;
  }
  .sections :global(a) {
    padding-inline: 0.625rem;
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
