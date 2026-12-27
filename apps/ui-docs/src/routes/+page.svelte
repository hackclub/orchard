<script lang="ts">
  import CopyBox from '$lib/brand/CopyBox.svelte';
  import Mark from '$lib/brand/Mark.svelte';
  import Screens from '$lib/brand/Screens.svelte';
  import WaveEdge from '$lib/brand/WaveEdge.svelte';
  import { componentCount, componentGroups } from '$lib/nav';
  import { previewOf } from '$lib/previews';

  const WIDE = ['table', 'tabs', 'page-header', 'alert'];
  const wide = (href: string) => WIDE.includes(href.split('/').at(-1) ?? '');
</script>

<svelte:head><title>Orchard UI</title></svelte:head>

<section class="hero" data-allow-clip>
  <div class="shell hero-grid">
    <div class="copy">
      <h1>
        Orchard’s <span class="strong">own</span> parts <br />for
        <em class="strong">any</em> app
      </h1>
      <p class="lead">{componentCount} Svelte components, ready for you or your agent.</p>
      <div class="mt-8"><CopyBox /></div>
    </div>
    <div class="mark"><Mark /></div>
  </div>
  <div class="edge"><WaveEdge fill="var(--field)" /></div>
</section>

<section class="field pt-14 pb-20 md:pt-20 md:pb-28" aria-labelledby="screens-heading">
  <div class="shell">
    <h2 id="screens-heading">Whole screens, same parts</h2>
    <div class="mt-10"><Screens /></div>
  </div>
</section>

<section class="field pb-20 md:pb-28" id="components" aria-labelledby="components-heading">
  <div class="shell">
    <h2 id="components-heading">Components</h2>
    {#each componentGroups as group (group.id)}
      <h3 class="mt-10 mb-4 text-title-2 font-medium">{group.title}</h3>
      <ul class="grid grid-flow-dense grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {#each group.items as item (item.href)}
          {@const Preview = previewOf(item.href)}
          <li class="tile relative grid min-w-0 {wide(item.href) ? 'sm:col-span-2' : ''}">
            <a href={item.href} class="text-headline font-medium">{item.title}</a>
            <div
              class="canvas grid h-52 grid-cols-1 grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden px-4 pb-4 [:where(&)>*]:max-w-full [:where(&)>*]:min-w-0"
              inert
              aria-hidden="true"
            >
              {#if Preview}<Preview />{/if}
            </div>
          </li>
        {/each}
      </ul>
    {/each}
  </div>
</section>

<footer class="closing">
  <div class="field"><WaveEdge fill="var(--brand)" /></div>
  <div class="shell closing-row">
    <p class="closing-line">
      Make it <span class="strong">your</span> color, keep the <em class="strong">craft</em>
    </p>
    <a href="/tokens" class="pill">See the tokens</a>
  </div>
</footer>

<style>
  .shell {
    max-width: 93.25rem;
    margin-inline: auto;
    padding-inline: 1.5rem;
  }
  .hero {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    padding-bottom: 5.5rem;
    background: var(--brand);
    color: white;
  }
  .hero-grid {
    position: relative;
    display: grid;
    gap: 3rem;
    padding-top: 7rem;
  }
  h1 {
    font-size: clamp(2.25rem, 1.4rem + 3.6vw, 3.5rem);
    font-weight: 500;
    line-height: 1.26;
    font-variation-settings: 'ROND' 100;
  }
  .strong {
    font-weight: 800;
  }
  em {
    padding-right: 0.04em;
  }
  .lead {
    max-width: 28rem;
    margin-top: 0.75rem;
    font-size: clamp(1.25rem, 1rem + 0.8vw, 1.5rem);
    line-height: 1.35;
  }
  .mark {
    width: 30rem;
    margin-left: calc(50% - 15rem);
  }
  .edge {
    position: absolute;
    inset: auto 0 0;
  }
  .field {
    background: var(--field);
  }
  h2,
  h3 {
    color: var(--brand-ink);
  }
  h2 {
    font-size: 2rem;
    font-weight: 600;
    line-height: 1.2;
    text-align: center;
    text-wrap: balance;
  }
  .tile {
    border-radius: 0.875rem;
    background: var(--bg-surface);
  }
  .tile a {
    padding: 1rem 1rem 0.5rem;
    color: var(--brand-ink);
    text-decoration: none;
  }
  .tile a::after {
    position: absolute;
    inset: 0;
    border-radius: 0.875rem;
    content: '';
    transition: box-shadow var(--dur-fast) var(--ease-out);
  }
  .tile a:hover::after {
    box-shadow: inset 0 0 0 2px var(--brand);
  }
  .tile a:focus-visible {
    outline: none;
  }
  .tile a:focus-visible::after {
    outline: 2px solid var(--brand-ink);
    outline-offset: 2px;
  }
  .closing {
    background: var(--brand);
    color: white;
  }
  .closing-row {
    display: grid;
    justify-items: center;
    gap: 2rem;
    padding-block: 4rem 5rem;
    text-align: center;
  }
  .closing-line {
    font-size: clamp(1.75rem, 1.2rem + 2vw, 2.5rem);
    line-height: 1.26;
    text-wrap: balance;
  }
  .pill {
    padding: 0.625rem 1rem;
    border-radius: 0.5rem;
    background: white;
    color: var(--brand-deep);
    font-size: var(--text-title-3);
    text-decoration: none;
  }
  .pill:hover {
    background: #ffdfe3;
  }
  .pill:focus-visible {
    outline: 2px solid white;
    outline-offset: 3px;
  }
  @media (width >= 48rem) {
    .shell {
      padding-inline: 3rem;
    }
  }
  @media (width >= 60rem) {
    .hero-grid {
      align-items: center;
      min-height: clamp(38rem, calc(100svh - 5.5rem), 50rem);
      padding-top: 4rem;
    }
    .copy {
      position: relative;
      z-index: 1;
      max-width: 34rem;
    }
    .mark {
      position: absolute;
      right: -5rem;
      bottom: -9rem;
      width: clamp(28rem, 53vw, 47rem);
    }
  }
</style>
