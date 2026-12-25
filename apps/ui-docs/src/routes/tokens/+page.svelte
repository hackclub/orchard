<script lang="ts">
  const scales = ['neutral', 'accent', 'red', 'amber', 'green', 'blue'];
  const steps = Array.from({ length: 10 }, (_, i) => i + 1);
  const semantic = [
    {
      group: 'Text',
      names: ['text-default', 'text-muted', 'text-faint', 'text-link', 'text-on-accent']
    },
    {
      group: 'Background',
      names: ['bg-app', 'bg-surface', 'bg-raised', 'bg-sunken', 'bg-hover', 'bg-active']
    },
    { group: 'Border', names: ['border-default', 'border-strong'] },
    {
      group: 'Status',
      names: ['status-success', 'status-warning', 'status-error', 'status-info', 'status-neutral']
    },
    {
      group: 'Status background',
      names: ['status-success-bg', 'status-warning-bg', 'status-error-bg', 'status-info-bg']
    }
  ];
  const type = [
    'display',
    'title-1',
    'title-2',
    'title-3',
    'headline',
    'body',
    'callout',
    'caption',
    'micro'
  ];
  const space = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16];
  const radii = [
    ['floor', 'radius-floor'],
    ['control', 'radius-control'],
    ['card', 'radius-card'],
    ['panel', 'radius-panel'],
    ['widget', 'radius-widget'],
    ['sheet', 'radius-sheet']
  ];
  const elevations = [1, 2, 3, 4];
  const durations = ['dur-fast', 'dur-base'];
</script>

<svelte:head><title>Tokens - Orchard UI</title></svelte:head>

<h1 class="text-title-1 text-fg">Tokens</h1>
<p class="mt-1 line-clamp-1 text-body text-muted">Read live from the CSS variables on this page.</p>

<section class="section" aria-labelledby="t-color">
  <h2 id="t-color" class="text-title-3 text-fg">Colour scales</h2>
  <div class="mt-4 grid gap-4">
    {#each scales as scale (scale)}
      <div>
        <h3 class="mb-1 text-callout text-muted">{scale}</h3>
        <div
          class="grid grid-cols-5 overflow-hidden rounded-card border border-edge sm:grid-cols-10"
        >
          {#each steps as step (step)}
            <div
              class="h-12 sm:h-14"
              style:background="var(--{scale}-{step})"
              title="--{scale}-{step}"
            ></div>
          {/each}
        </div>
      </div>
    {/each}
  </div>
</section>

<section class="section" aria-labelledby="t-semantic">
  <h2 id="t-semantic" class="text-title-3 text-fg">Semantic</h2>
  <div class="mt-4 grid gap-6 sm:grid-cols-2">
    {#each semantic as set (set.group)}
      <div>
        <h3 class="mb-2 text-callout text-muted">{set.group}</h3>
        <ul class="grid gap-1">
          {#each set.names as name (name)}
            <li class="flex items-center gap-3 text-callout">
              <span
                class="size-6 shrink-0 rounded-floor border border-edge-strong"
                style:background="var(--{name})"
              ></span>
              <code class="min-w-0 truncate font-mono text-caption">--{name}</code>
            </li>
          {/each}
        </ul>
      </div>
    {/each}
  </div>
</section>

<section class="section" aria-labelledby="t-type">
  <h2 id="t-type" class="text-title-3 text-fg">Type scale</h2>
  <ul class="mt-4 grid gap-3">
    {#each type as name (name)}
      <li class="grid items-baseline gap-x-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <code class="font-mono text-caption text-muted">--text-{name}</code>
        <span class="truncate" style:font-size="var(--text-{name})">The quick brown fox</span>
      </li>
    {/each}
  </ul>
</section>

<section class="section" aria-labelledby="t-space">
  <h2 id="t-space" class="text-title-3 text-fg">Spacing</h2>
  <ul class="mt-4 grid gap-2">
    {#each space as n (n)}
      <li class="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-x-4">
        <code class="font-mono text-caption text-muted">--space-{n}</code>
        <span class="h-3 rounded-floor bg-accent" style:width="var(--space-{n})"></span>
      </li>
    {/each}
  </ul>
</section>

<section class="section" aria-labelledby="t-radius">
  <h2 id="t-radius" class="text-title-3 text-fg">Radius</h2>
  <ul class="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
    {#each radii as [label, name] (name)}
      <li class="grid gap-2">
        <span
          class="block h-20 border border-edge-strong bg-raised"
          style:border-radius="var(--{name})"
        ></span>
        <code class="font-mono text-caption text-muted">--{name}</code>
        <span class="text-caption text-faint">{label}</span>
      </li>
    {/each}
  </ul>
</section>

<section class="section" aria-labelledby="t-elev">
  <h2 id="t-elev" class="text-title-3 text-fg">Elevation</h2>
  <ul class="mt-4 grid grid-cols-2 gap-6 sm:grid-cols-4">
    {#each elevations as n (n)}
      <li class="grid gap-2">
        <span class="block h-20 rounded-card bg-raised" style:box-shadow="var(--elev-{n})"></span>
        <code class="font-mono text-caption text-muted">--elev-{n}</code>
      </li>
    {/each}
  </ul>
</section>

<section class="section" aria-labelledby="t-motion">
  <h2 id="t-motion" class="text-title-3 text-fg">Motion</h2>
  <p class="mt-1 text-callout text-muted">Hover a track to run it. Reduced motion shortens it.</p>
  <ul class="mt-4 grid gap-3">
    {#each durations as name (name)}
      <li class="grid items-center gap-x-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <code class="font-mono text-caption text-muted">--{name}</code>
        <div class="track group h-8 rounded-control border border-edge bg-sunken p-1">
          <span
            class="block size-6 rounded-floor bg-accent transition-transform group-hover:translate-x-[calc(100cqw-1.5rem)]"
            style:transition-duration="var(--{name})"
            style:transition-timing-function="var(--ease-out)"
          ></span>
        </div>
      </li>
    {/each}
  </ul>
</section>

<section class="section" aria-labelledby="t-focus">
  <h2 id="t-focus" class="text-title-3 text-fg">Focus ring</h2>
  <button
    type="button"
    class="focus-demo mt-4 rounded-control border border-edge-strong bg-surface px-4 py-2 text-body"
    aria-label="Focus ring preview"
    title="Focus this button to see the ring"
  >
    Focus me
  </button>
</section>

<style>
  .section {
    margin-top: 3rem;
  }
  .track {
    container-type: inline-size;
  }
  .focus-demo:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
</style>
