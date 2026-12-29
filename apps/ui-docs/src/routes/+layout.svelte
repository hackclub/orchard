<script lang="ts">
  import '../app.css';
  import { onMount, untrack } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import sans from '@orchardlabs/ui/fonts/Allo/Allo-Variable.woff2?url';
  import mono from '@orchardlabs/ui/fonts/JetBrains_Mono/JetBrainsMono-Regular.woff2?url';
  import { page } from '$app/state';
  import { afterNavigate, goto, onNavigate } from '$app/navigation';
  import { carryShared } from '@orchardlabs/ui';
  import { Reticle } from '@orchardlabs/ui/reticle';
  import { motionLevel } from '@orchardlabs/ui/motion';
  import { EASE, FADE, TEMPO, setTempo, tempo } from '@orchardlabs/ui/tokens/springs';
  import DocsBar from '$lib/DocsBar.svelte';
  import DocsNav from '$lib/DocsNav.svelte';
  import NavSheet from '$lib/NavSheet.svelte';
  import Search from '$lib/Search.svelte';
  import { motion } from '$lib/motion.svelte';
  import { chromeCss, theme } from '$lib/theme.svelte';

  let { children } = $props();

  const compact = new MediaQuery('width < 64rem');
  const cramped = new MediaQuery('width < 80rem');
  let navOpen = $state(false);
  let searchOpen = $state(false);
  let measuring = $state(false);

  const path = $derived(page.url.pathname);
  const screen = $derived(page.url.pathname.startsWith('/screens/'));
  const sheet = $derived(screen ? cramped.current : compact.current);

  $effect(() => {
    void path;
    const slow = untrack(() => Number(page.url.searchParams.get('tempo')));
    if (!(slow > 0)) return;
    setTempo(slow);
    return () => setTempo(TEMPO);
  });

  onMount(() => {
    theme.init();
    const stop = motion.init();
    document.documentElement.dataset.ready = '';
    return stop;
  });

  function settle() {
    if (!('sharedNav' in document.documentElement.dataset)) return;
    const transition = document.startViewTransition(() => {});
    transition.ready.catch(() => {});
    transition.skipTransition();
  }

  function fadeIn() {
    if (motionLevel() === 'off') return;
    document
      .querySelector('[data-page]')
      ?.animate({ opacity: [0, 1] }, { duration: FADE.in * tempo(), easing: EASE.out });
  }

  let correcting = false;

  async function matchAddress(left: URL | undefined, top: number) {
    const { pathname, search } = page.url;
    if (location.pathname === pathname && location.search === search) return;
    correcting = true;
    const back = location.pathname === left?.pathname && location.search === left.search;
    await goto(location.href, { replaceState: true, noScroll: back }).finally(
      () => (correcting = false)
    );
    if (back) scrollTo({ top, behavior: 'instant' });
  }

  onNavigate((navigation) => {
    const paths = [navigation.from?.url.pathname, navigation.to?.url.pathname];
    if (paths[0] === paths[1]) return;
    const complete = navigation.complete.catch(() => {});
    if (correcting || (navigation.type === 'popstate' && !paths.includes('/components'))) {
      settle();
      complete.then(fadeIn);
      return;
    }
    const { scrollY: top } = window;
    complete.then(() => matchAddress(navigation.from?.url, top));
    return carryShared({ complete }, { page: () => document.querySelector('[data-page]') });
  });

  afterNavigate(() => {
    navOpen = false;
  });

  $effect(() => {
    if (!sheet) navOpen = false;
  });
</script>

<svelte:head>
  {#each [sans, mono] as font (font)}
    <link rel="preload" href={font} as="font" type="font/woff2" crossorigin="anonymous" />
  {/each}
  {@html `<style>${chromeCss}</style>`}
</svelte:head>

<div class="frame text-fg" class:frame--screen={screen}>
  <aside data-material="chrome"><DocsNav /></aside>
  <div class="column">
    <DocsBar
      sheet={screen}
      {navOpen}
      bind:measuring
      onnav={() => (navOpen = true)}
      onsearch={() => (searchOpen = true)}
    />
    {#if screen}
      <div data-page>{@render children()}</div>
    {:else}
      <main data-page>{@render children()}</main>
    {/if}
  </div>
</div>

<NavSheet bind:open={navOpen} trigger={() => document.querySelector('[data-nav-trigger] > *')} />
<Search bind:open={searchOpen} />
<Reticle enabled bind:active={measuring} page=".docs-page" />

<style>
  aside {
    position: sticky;
    top: 0;
    z-index: var(--z-nav);
    display: none;
    box-sizing: border-box;
    width: var(--nav-width);
    height: 100dvh;
    backdrop-filter: none;
  }
  .column {
    min-width: 0;
  }
  @media (width >= 64rem) {
    .frame:not(.frame--screen) {
      display: grid;
      grid-template-columns: var(--nav-width) minmax(0, 1fr);
      align-items: start;
    }
    .frame:not(.frame--screen) > aside {
      display: block;
    }
  }
  @media (width >= 80rem) {
    .frame--screen {
      display: grid;
      grid-template-columns: var(--nav-width) minmax(0, 1fr);
      align-items: start;
    }
    .frame--screen > aside {
      display: block;
    }
  }
</style>
