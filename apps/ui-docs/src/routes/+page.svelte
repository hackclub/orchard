<script lang="ts">
  import { SegmentedControl } from '@orchardlabs/ui';
  import { ArrowUpRight } from 'lucide-svelte';
  import CopyButton from '$lib/CopyButton.svelte';
  import Showcase from '$lib/Showcase.svelte';
  import { componentCount, componentGroups } from '$lib/nav';
  import { previewOf } from '$lib/previews';

  const install = 'pnpm add @orchardlabs/ui --workspace';
  const prompt =
    'Build me a booking app with @orchardlabs/ui. Read its AGENTS.md first and use its components for every screen.';

  let group = $state('all');
  const filters = [
    { value: 'all', label: 'All' },
    ...componentGroups.map(({ id, title }) => ({ value: id, label: title }))
  ];
  const tiles = $derived(
    componentGroups.filter(({ id }) => group === 'all' || id === group).flatMap((g) => g.items)
  );
</script>

<svelte:head><title>Orchard UI</title></svelte:head>

<section class="stage px-4 pb-20 md:px-8 md:pb-28">
  <div
    class="mx-auto grid max-w-[80rem] grid-cols-1 justify-items-center pt-14 text-center md:pt-20"
  >
    <h1 class="headline text-fg">Point Claude at it. <br />Get an app that looks right.</h1>
    <p class="mt-5 text-title-3 font-normal text-muted">
      {componentCount} Svelte components, tokens and writing rules, grown in Orchard.
    </p>

    <div class="composer mt-9 grid w-full grid-cols-1 max-w-[38rem] text-left">
      <div class="flex items-start gap-3 p-4 md:p-5">
        <p class="min-w-0 flex-1 text-headline font-normal text-fg">{prompt}</p>
        <CopyButton text={prompt} label="Copy prompt" size="md" />
      </div>
      <div class="flex items-center gap-3 border-t border-edge py-2 pr-4 pl-4 md:pr-5 md:pl-5">
        <code
          class="install min-w-0 flex-1 overflow-x-auto rounded-floor font-mono text-callout whitespace-nowrap text-muted"
          >{install}</code
        >
        <CopyButton text={install} label="Copy install command" size="md" />
      </div>
    </div>

    <div class="mt-14 w-full md:mt-16"><Showcase /></div>
  </div>
</section>

<section id="components" aria-labelledby="components-heading" class="px-4 pb-24 md:px-8 md:pb-32">
  <div class="mx-auto max-w-[80rem]">
    <div class="flex flex-wrap items-end justify-between gap-5">
      <h2 id="components-heading" class="section-title text-fg">
        Every component, <span class="text-muted">drawn live.</span>
      </h2>
      <div class="filters -mx-1 max-w-full overflow-x-auto p-1">
        <SegmentedControl
          label="Component group"
          value={group}
          options={filters}
          onchange={(value) => (group = value)}
        />
      </div>
    </div>
    <ul class="mt-8 grid grid-flow-dense grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {#each tiles as item (item.href)}
        {@const Preview = previewOf(item.href)}
        <li
          class="tile relative grid min-w-0 {item.href.endsWith('/table') ? 'sm:col-span-2' : ''}"
        >
          <div
            class="canvas grid h-64 grid-cols-1 grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden p-6 [:where(&)>*]:max-w-full [:where(&)>*]:min-w-0"
            inert
            aria-hidden="true"
          >
            {#if Preview}<Preview />{/if}
          </div>
          <a
            href={item.href}
            class="flex items-center justify-between px-5 pb-4 text-headline text-fg no-underline after:absolute after:inset-0"
          >
            {item.title}
            <span class="arrow text-muted" aria-hidden="true"><ArrowUpRight size={16} /></span>
          </a>
        </li>
      {/each}
    </ul>
  </div>
</section>

<style>
  .stage {
    background:
      radial-gradient(
        58rem 30rem at 50% 34rem,
        color-mix(in oklab, var(--accent) 34%, transparent),
        transparent 72%
      ),
      radial-gradient(
        90rem 44rem at 50% 42rem,
        color-mix(in oklab, var(--accent) 16%, transparent),
        transparent 74%
      );
  }
  .headline {
    font-size: clamp(1.625rem, 0.75rem + 5.1vw, 4.75rem);
    font-weight: 650;
    line-height: 1.04;
    letter-spacing: -0.042em;
    text-wrap: balance;
  }
  .section-title {
    font-size: clamp(1.75rem, 1.3rem + 1.6vw, 2.5rem);
    font-weight: 650;
    line-height: 1.12;
    letter-spacing: -0.03em;
  }
  .composer {
    border-radius: var(--radius-widget);
    background: var(--bg-raised);
    box-shadow: var(--elev-4);
  }
  .install,
  .filters {
    scrollbar-width: none;
  }
  .tile {
    border-radius: var(--radius-widget);
    background: var(--bg-surface);
    box-shadow: inset 0 0 0 1px var(--border-default);
    transition: box-shadow var(--dur-base) var(--ease-out);
  }
  .tile:hover {
    box-shadow:
      inset 0 0 0 1px var(--border-strong),
      var(--elev-3);
  }
  .arrow {
    transition:
      transform var(--dur-base) var(--ease-out),
      color var(--dur-fast) var(--ease-out);
  }
  .tile:hover .arrow {
    transform: translate(2px, -2px);
    color: var(--text-default);
  }
  .tile a::after {
    border-radius: var(--radius-widget);
  }
  .tile a:focus-visible {
    outline: none;
  }
  .tile a:focus-visible::after {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
</style>
