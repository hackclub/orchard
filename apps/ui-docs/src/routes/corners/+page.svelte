<script lang="ts">
  import {
    CORNER,
    TILE,
    cornerRadius,
    innerRadius,
    switcherRadius,
    tileRadius
  } from '@orchardlabs/ui/tokens/corner';
  import Block from '$lib/Block.svelte';
  import Page from '$lib/Page.svelte';

  const sizes = [20, 28, 36, 44, 56, 72, 96, 128];
  const reach = 160;
  const tall = 32;
  const bend = CORNER.card * 2;
  const nests = [
    { name: 'Card', outer: CORNER.card, inset: 12 },
    { name: 'Panel', outer: CORNER.panel, inset: 8 },
    { name: 'Menu', outer: CORNER.panel, inset: 6 },
    { name: 'Dialog', outer: CORNER.sheet, inset: 16 }
  ];
  const tracks = [28, 32, 40];

  const rem = (px: number) => `${px / 16}rem`;
  const shaped = (size: number) =>
    size <= bend ? rem(cornerRadius(size)) : drawn(cornerRadius(size));
  const drawn = (px: number) => `calc(${rem(px)} * var(--corner-scale))`;
</script>

<svelte:head><title>Corners - Orchard Design System</title></svelte:head>

<Page title="Corners">
  <Block title="One curve" id="curve">
    <figure class="plot">
      <svg viewBox="0 0 {reach} {tall}" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 {tall} L{bend} {tall - CORNER.card} H{reach}" />
      </svg>
      {#each sizes as size (size)}
        <span
          class="mark"
          style:left="{(size / reach) * 100}%"
          style:bottom="{(cornerRadius(size) / tall) * 100}%"
        ></span>
      {/each}
      <figcaption class="axis">
        <span>Radius {CORNER.card} at {bend} and up</span>
        <span>Half the short side</span>
      </figcaption>
    </figure>
    <ul class="sizes">
      {#each sizes as size (size)}
        <li>
          <span
            class="shape"
            data-reticle-skip
            style:width={rem(size)}
            style:height={rem(size)}
            class:plain={size <= bend}
            style:border-radius={shaped(size)}
          ></span>
          <span class="label"><b>{size}</b> {cornerRadius(size)}</span>
        </li>
      {/each}
    </ul>
  </Block>

  <Block title="Squircle and plain" id="squircle">
    <div class="pair">
      {#each [true, false] as squircle (squircle)}
        <figure>
          <ul class="sizes">
            {#each [72, 96, 128] as size (size)}
              <li>
                <span
                  class="shape"
                  data-reticle-skip
                  class:plain={!squircle}
                  style:width={rem(size)}
                  style:height={rem(size)}
                  style:border-radius={squircle
                    ? drawn(cornerRadius(size))
                    : rem(cornerRadius(size))}
                ></span>
              </li>
            {/each}
          </ul>
          <figcaption class="label">{squircle ? 'Squircle' : 'Plain border-radius'}</figcaption>
        </figure>
      {/each}
      <figure class="over">
        <span class="lens">
          <span class="lens-shape plain" data-reticle-skip></span>
          <span class="lens-shape" data-reticle-skip></span>
        </span>
        <figcaption class="label">Both, four times larger</figcaption>
      </figure>
    </div>
  </Block>

  <Block title="Nested" id="nested">
    <ul class="nests">
      {#each nests as { name, outer, inset } (name)}
        <li>
          <span
            class="shape outer"
            data-reticle-skip
            style:padding={rem(inset)}
            style:border-radius={drawn(outer)}
          >
            <span class="inner" style:border-radius={drawn(innerRadius(outer, inset, 96))}></span>
          </span>
          <span class="label"
            ><b>{name}</b>
            {outer} − {inset} = {innerRadius(outer, inset, 96)}</span
          >
        </li>
      {/each}
    </ul>
  </Block>

  <Block title="Switchers" id="switchers">
    <ul class="sizes">
      {#each tracks as height (height)}
        <li>
          <span
            class="track"
            data-switcher
            style:height={rem(height)}
            style:border-radius={rem(switcherRadius(height))}
          >
            <span class="thumb" style:border-radius={rem(switcherRadius(height) - 2)}></span>
          </span>
          <span class="label"><b>{height}</b> {switcherRadius(height)}</span>
        </li>
      {/each}
    </ul>
  </Block>

  <Block title="Tiles" id="tiles">
    <ul class="sizes">
      {#each Object.values(TILE) as size (size)}
        <li>
          <span
            class="shape"
            data-reticle-skip
            style:width={rem(size)}
            style:height={rem(size)}
            style:border-radius={drawn(tileRadius(size))}
          ></span>
          <span class="label"><b>{size}</b> {tileRadius(size)}</span>
        </li>
      {/each}
    </ul>
  </Block>
</Page>

<style>
  figure {
    margin: 0;
  }
  .plot {
    position: relative;
    height: 8rem;
    margin-bottom: var(--gap-group);
    border-bottom: 1px solid var(--border-strong);
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  path {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
  }
  .mark {
    position: absolute;
    width: 0.5rem;
    height: 0.5rem;
    margin: 0 0 -0.25rem -0.25rem;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 2px var(--bg-app);
  }
  .axis {
    position: absolute;
    right: 0;
    bottom: var(--space-2);
    display: grid;
    justify-items: end;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-variant-numeric: tabular-nums;
  }
  ul {
    list-style: none;
  }
  .sizes {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-6) var(--space-4);
  }
  li {
    display: grid;
    justify-items: start;
    gap: var(--gap-related);
    min-width: 0;
  }
  .shape {
    display: block;
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: inset 0 0 0 1px var(--border-strong);
  }
  .plain {
    corner-shape: round;
  }
  .label {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-variant-numeric: tabular-nums;
  }
  .label b {
    color: var(--text-default);
    font-weight: var(--weight-medium);
  }
  .pair {
    display: grid;
    gap: var(--gap-group);
  }
  .pair figure {
    display: grid;
    gap: var(--gap-row);
    align-content: end;
  }
  .lens {
    position: relative;
    display: block;
    height: 8rem;
    overflow: hidden;
  }
  .lens-shape {
    position: absolute;
    top: 1px;
    left: 1px;
    width: 32rem;
    height: 32rem;
    border: 1.5px solid var(--accent);
    border-radius: calc(var(--radius-card) * 4 * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .lens-shape.plain {
    border-color: var(--text-faint);
    border-radius: calc(var(--radius-card) * 4);
    corner-shape: round;
  }
  .nests {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-6) var(--space-4);
  }
  .nests li {
    justify-items: stretch;
  }
  .outer {
    height: 8rem;
  }
  .inner {
    display: block;
    height: 100%;
    corner-shape: var(--corner);
    background: var(--bg-active);
  }
  .track {
    display: block;
    width: 10rem;
    padding: 2px;
    corner-shape: var(--corner-capsule);
    background: var(--control-fill);
    box-shadow: var(--depth-recessed);
  }
  .thumb {
    display: block;
    width: 50%;
    height: 100%;
    corner-shape: var(--corner-capsule);
    background: var(--depth-sheen), var(--bg-raised);
    box-shadow: var(--depth-raised);
  }
  @media (width >= 48rem) {
    .pair {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .nests {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
</style>
