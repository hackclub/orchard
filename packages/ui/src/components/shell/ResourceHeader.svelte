<script lang="ts">
  import { shared } from '../../motion/index';
  import { partKey } from '../navigation/part';
  import MiddleTruncate from './MiddleTruncate.svelte';
  import { enter } from './motion';
  import type { ResourceHeaderProps } from './types';

  let {
    title,
    leading = undefined,
    badges = undefined,
    actions = undefined,
    facts = undefined
  }: ResourceHeaderProps = $props();
</script>

<section class="rh" data-surface="card" class:rh--lead={!!leading} {@attach enter({ y: 8 })}>
  {#if leading}<div class="rh-lead" {@attach shared(partKey('icon', title))}>
      {@render leading()}
    </div>{/if}
  <div class="rh-main">
    <div class="rh-top">
      <div class="rh-identity">
        <h1 class="rh-name" aria-label={title} {@attach shared(partKey('title', title))}>
          <MiddleTruncate text={title} side="bottom" />
        </h1>
        {#if badges}{@render badges()}{/if}
      </div>
      {#if actions}<div class="rh-actions">{@render actions()}</div>{/if}
    </div>
    {#if facts}<div class="rh-facts">{@render facts()}</div>{/if}
  </div>
</section>

<style>
  .rh {
    --rh-inset: calc(var(--section-r, var(--radius-card)) - var(--space-2));
    padding: var(--space-5) var(--space-6);
    border-radius: calc(var(--section-r, var(--radius-card)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .rh--lead {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: var(--rh-inset);
    --rh-lead-r: max(
      var(--radius-floor),
      calc(var(--section-r, var(--radius-card)) - var(--rh-inset))
    );
    --avatar-radius: var(--rh-lead-r);
  }
  .rh-lead {
    --tile-r-max: var(--radius-control);
    display: flex;
    flex-shrink: 0;
  }
  .rh-main {
    flex: 1 1 auto;
    min-width: 0;
  }
  .rh--lead .rh-facts {
    padding-top: var(--space-1);
  }
  .rh-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3) var(--space-4);
    flex-wrap: wrap;
    min-width: 0;
  }
  .rh-identity {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    flex-wrap: wrap;
    flex: 1 1 16rem;
    min-width: 0;
  }
  .rh-name {
    min-width: 0;
    max-width: 100%;
    margin: 0;
    font-size: var(--text-title-1);
    line-height: var(--lh-title-1);
    letter-spacing: var(--track-title);
    font-weight: var(--weight-semibold);
    color: var(--text-default);
    white-space: nowrap;
  }
  .rh-actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
  }
  .rh-facts {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-6);
    min-width: 0;
    padding-top: var(--space-3);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
  }
  .rh-facts > :global(*) {
    max-width: 100%;
  }
  @media (max-width: 640px) {
    .rh {
      padding: var(--space-4);
    }
    .rh-actions {
      flex-wrap: wrap;
      width: 100%;
      justify-content: flex-start;
    }
    .rh--lead {
      align-items: flex-start;
    }
    .rh--lead .rh-identity {
      flex-basis: 8rem;
    }
    .rh--lead .rh-actions {
      width: auto;
    }
  }
</style>
