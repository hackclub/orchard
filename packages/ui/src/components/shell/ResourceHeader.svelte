<script lang="ts">
  import { shared } from '../../motion/index';
  import { partKey } from '../navigation/part';
  import MiddleTruncate from './MiddleTruncate.svelte';
  import type { ResourceHeaderProps } from './types';

  let {
    title,
    leading = undefined,
    badges = undefined,
    actions = undefined,
    facts = undefined
  }: ResourceHeaderProps = $props();
</script>

<section
  class="rh"
  data-surface="card"
  data-asymmetric={actions && !leading ? '' : undefined}
  class:rh--lead={!!leading}
>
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
    --rh-inset: var(--space-3);
    padding: var(--rh-inset);
    border-radius: calc(var(--section-r, var(--radius-card)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .rh--lead {
    display: flex;
    align-items: center;
    gap: var(--space-5);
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
  .rh:not(.rh--lead) .rh-main {
    padding: 0 0 calc(var(--space-5) - var(--rh-inset)) calc(var(--space-6) - var(--rh-inset));
  }
  .rh--lead .rh-facts {
    padding-top: var(--gap-label);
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
    flex-wrap: wrap;
    gap: var(--space-2);
    min-width: 0;
    max-width: 100%;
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
  .rh-actions:empty,
  .rh-facts:empty {
    display: none;
  }
  @media (max-width: 640px) {
    .rh {
      padding: var(--space-4);
    }
    .rh:not(.rh--lead) .rh-main {
      padding: 0;
    }
    .rh--lead {
      align-items: flex-start;
    }
    .rh-actions {
      width: 100%;
      justify-content: flex-start;
    }
  }
</style>
