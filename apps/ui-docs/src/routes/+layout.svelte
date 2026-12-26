<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { page } from '$app/state';
  import { afterNavigate } from '$app/navigation';
  import { Menu, X, Sun, Moon, Palette, RotateCcw } from 'lucide-svelte';
  import { componentGroups, examples } from '$lib/nav';
  import { theme, PRESETS } from '$lib/theme.svelte';

  let { children } = $props();

  const narrow = new MediaQuery('width < 48rem');
  let navOpen = $state(false);
  let accentOpen = $state(false);
  let accentButton = $state<HTMLButtonElement>();
  let menuButton = $state<HTMLButtonElement>();

  onMount(() => {
    theme.init();
    document.documentElement.dataset.ready = '';
  });

  afterNavigate(() => {
    navOpen = false;
  });

  const isActive = (href: string) =>
    href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);

  function onKeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    if (accentOpen) {
      accentOpen = false;
      accentButton?.focus();
    } else if (navOpen) {
      navOpen = false;
      menuButton?.focus();
    }
  }
</script>

<svelte:window onkeydown={onKeydown} />

<div class="min-h-dvh bg-app text-fg">
  <header
    class="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-edge bg-surface px-3 md:px-4"
  >
    <button
      bind:this={menuButton}
      type="button"
      class="control inline-flex items-center justify-center md:hidden"
      aria-label={navOpen ? 'Close navigation' : 'Open navigation'}
      title={navOpen ? 'Close navigation' : 'Open navigation'}
      aria-expanded={navOpen}
      aria-controls="docs-nav"
      onclick={() => (navOpen = !navOpen)}
    >
      {#if navOpen}<X size={18} />{:else}<Menu size={18} />{/if}
    </button>
    <a
      href="/"
      class="rounded-control px-2 py-1 text-headline text-fg no-underline"
      aria-label="Orchard UI home"
      title="Orchard UI home"
    >
      Orchard UI
    </a>
    <div class="ml-auto flex items-center gap-2">
      <div class="relative">
        <button
          bind:this={accentButton}
          type="button"
          class="control inline-flex items-center justify-center"
          aria-label="Accent colour"
          title="Accent colour"
          aria-expanded={accentOpen}
          aria-controls="accent-panel"
          onclick={() => (accentOpen = !accentOpen)}
        >
          <Palette size={18} />
        </button>
        {#if accentOpen}
          <div
            id="accent-panel"
            role="group"
            aria-label="Accent colour"
            class="absolute right-0 top-full mt-2 grid w-64 max-w-[calc(100vw-1.5rem)] gap-3 rounded-card border border-edge bg-raised p-3 shadow-[var(--elev-3)]"
          >
            <div class="flex items-center gap-2">
              {#each PRESETS as preset (preset.name)}
                <button
                  type="button"
                  class="size-7 shrink-0 rounded-full border border-edge-strong"
                  style:background="oklch(0.62 0.19 {preset.hue - 20})"
                  aria-label="Accent preset {preset.name}"
                  aria-pressed={theme.hue === preset.hue}
                  title={preset.name}
                  onclick={() => theme.setHue(preset.hue)}
                ></button>
              {/each}
            </div>
            <label class="grid gap-1 text-callout text-muted">
              Hue
              <input
                type="range"
                min="0"
                max="359"
                step="1"
                value={theme.hue ?? PRESETS[0].hue}
                aria-label="Accent hue"
                title="Accent hue"
                class="accent-[var(--accent)]"
                oninput={(e) => theme.setHue(e.currentTarget.valueAsNumber)}
              />
            </label>
            <button
              type="button"
              class="control inline-flex items-center justify-center justify-self-start gap-2 px-3 text-callout"
              aria-label="Reset accent"
              title="Reset accent"
              onclick={() => theme.reset()}
            >
              <RotateCcw size={16} />
              Reset
            </button>
          </div>
        {/if}
      </div>
      <button
        type="button"
        class="control inline-flex items-center justify-center"
        aria-label={theme.dark ? 'Switch to light theme' : 'Switch to dark theme'}
        title={theme.dark ? 'Switch to light theme' : 'Switch to dark theme'}
        aria-pressed={theme.dark}
        data-testid="scheme-toggle"
        onclick={() => theme.toggleScheme()}
      >
        {#if theme.dark}<Sun size={18} />{:else}<Moon size={18} />{/if}
      </button>
    </div>
  </header>

  <div class="md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
    <nav
      id="docs-nav"
      aria-label="Documentation"
      class="{navOpen
        ? 'block'
        : 'hidden'} docs-nav fixed inset-x-0 top-14 bottom-0 z-20 overflow-y-auto border-r border-edge bg-surface p-3 md:sticky md:top-14 md:block md:h-[calc(100dvh-3.5rem)] md:inset-x-auto md:w-60"
    >
      <ul class="grid gap-1">
        <li>
          <a href="/" class="nav-link" aria-current={page.url.pathname === '/' ? 'page' : undefined}
            >Overview</a
          >
        </li>
        <li>
          <a
            href="/tokens"
            class="nav-link"
            aria-current={isActive('/tokens') ? 'page' : undefined}
          >
            Tokens
          </a>
        </li>
      </ul>

      <h2 class="nav-heading">Components</h2>
      {#if componentGroups.length === 0}
        <p class="px-3 text-callout text-muted">No component pages yet</p>
      {/if}
      {#each componentGroups as group (group.id)}
        <h3 class="px-3 pt-2 pb-1 text-callout font-medium text-muted">{group.title}</h3>
        <ul class="ml-3 grid gap-1 border-l border-edge pl-2">
          {#each group.items as item (item.href)}
            <li>
              <a
                href={item.href}
                class="nav-link"
                aria-current={isActive(item.href) ? 'page' : undefined}
              >
                {item.title}
              </a>
            </li>
          {/each}
        </ul>
      {/each}

      <h2 class="nav-heading">Examples</h2>
      {#if examples.length === 0}
        <p class="px-3 text-callout text-muted">No examples yet</p>
      {/if}
      <ul class="grid gap-1">
        {#each examples as item (item.href)}
          <li>
            <a
              href={item.href}
              class="nav-link"
              aria-current={isActive(item.href) ? 'page' : undefined}
            >
              {item.title}
            </a>
          </li>
        {/each}
      </ul>
    </nav>

    <main inert={navOpen && narrow.current} class="min-w-0 px-4 py-8 md:px-8">
      <div class="mx-auto w-full max-w-5xl">
        {@render children()}
      </div>
    </main>
  </div>
</div>

<style>
  .control {
    min-width: 2.25rem;
    height: 2.25rem;
    border-radius: var(--radius-control);
    border: 1px solid var(--border-default);
    background: var(--bg-surface);
    color: var(--text-default);
    cursor: pointer;
    transition: background-color var(--dur-fast) var(--ease-out);
  }
  .control:hover {
    background: var(--bg-hover);
  }
  .docs-nav {
    scrollbar-width: thin;
    scrollbar-color: color-mix(in oklab, var(--neutral-10) 22%, transparent) transparent;
  }
  .nav-link {
    display: block;
    padding: 0.4rem 0.75rem;
    border-radius: var(--radius-control);
    color: var(--text-muted);
    font-size: var(--text-body);
    text-decoration: none;
    overflow-wrap: anywhere;
  }
  .nav-link:hover {
    background: var(--bg-hover);
    color: var(--text-default);
  }
  .nav-link[aria-current='page'] {
    background: var(--bg-active);
    color: var(--text-default);
    font-weight: 600;
  }
  .nav-heading {
    margin: 1.5rem 0 0.25rem;
    padding: 0 0.75rem;
    font-size: var(--text-callout);
    font-weight: 650;
    color: var(--text-default);
  }
</style>
