<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import { group } from '../../motion/index';
  import { hint, isTruncated } from '../navigation/hint';
  import MiddleTruncate from './MiddleTruncate.svelte';
  import type { BreadcrumbsProps } from './types';

  let { crumbs, label = 'Breadcrumb', mono = false }: BreadcrumbsProps = $props();

  const full = (el: HTMLElement) => (isTruncated(el) ? el.textContent : null);
</script>

<nav class="crumbs" class:crumbs--mono={mono} aria-label={label}>
  <ol class="trail" {@attach group('plate', { rows: '.crumb--link' })}>
    {#each crumbs as crumb, i (i)}
      {@const last = i === crumbs.length - 1}
      <li class="item" class:item--first={i === 0} class:item--last={last}>
        {#if i > 0}
          <span class="sep" aria-hidden="true"><ChevronRight size={14} strokeWidth={1.75} /></span>
        {/if}
        {#if crumb.href && !last}
          <a href={crumb.href} class="crumb crumb--link">
            {#if crumb.icon}
              {@const Glyph = crumb.icon}
              <Glyph size={16} strokeWidth={1.75} aria-hidden="true" />
            {/if}
            <span class="text" data-allow-clip {@attach hint(full, 'bottom')}>{crumb.label}</span>
          </a>
        {:else}
          <span class="crumb" class:crumb--current={last} aria-current={last ? 'page' : undefined}>
            {#if crumb.icon}
              {@const Glyph = crumb.icon}
              <Glyph size={16} strokeWidth={1.75} aria-hidden="true" />
            {/if}
            {#if last}<MiddleTruncate text={crumb.label} side="bottom" />{:else}<span
                class="text"
                data-allow-clip
                {@attach hint(full, 'bottom')}>{crumb.label}</span
              >{/if}
          </span>
        {/if}
      </li>
    {/each}
  </ol>
</nav>

<style>
  .crumbs {
    min-width: 0;
  }
  .crumbs--mono .crumb {
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-size: var(--text-callout);
  }
  .trail {
    display: flex;
    align-items: center;
    min-width: 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .item {
    display: flex;
    align-items: center;
    --least: var(--control-sm);
    flex-shrink: 99999;
    min-width: calc(var(--least) + 14px);
  }
  .item--first {
    min-width: var(--least);
  }
  .item--last {
    flex-shrink: 1;
    min-width: 0;
  }
  .sep {
    display: flex;
    flex-shrink: 0;
    margin: 0;
    color: var(--text-faint);
  }
  .crumb {
    display: inline-flex;
    align-items: center;
    gap: var(--gap-control-sm);
    min-width: 0;
    height: var(--control-sm);
    padding: 0 var(--space-1);
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    color: var(--text-muted);
    font-size: var(--text-body);
    font-weight: var(--weight-regular);
    text-decoration: none;
  }
  .item--first .crumb {
    margin-left: calc(var(--space-1) * -1);
  }
  .crumb--link {
    position: relative;
    min-width: var(--least);
    transition: color var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .crumb--link:hover {
      color: var(--text-default);
    }
  }
  .crumb--link:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: -2px;
  }
  @media (pointer: coarse) {
    .item {
      --least: 2.75rem;
    }
    .crumb--link::before {
      content: '';
      position: absolute;
      inset: -0.5rem 0;
    }
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .crumb--link:active {
      background: var(--float-press);
    }
  }
  .crumb--current {
    color: var(--text-default);
    font-weight: var(--weight-medium);
  }
  .crumb :global(svg) {
    flex-shrink: 0;
    color: var(--text-faint);
  }
  .crumb--current :global(svg) {
    color: var(--text-muted);
  }
  .text {
    display: block;
    min-width: 0;
    max-width: 12rem;
    overflow-x: clip;
    padding-block: 0.3em;
    margin-block: -0.3em;
    white-space: nowrap;
    text-overflow: ellipsis;
    text-box: trim-both cap alphabetic;
  }
  .crumb--current :global(:is(.head, .end)) {
    padding-block: 0.3em;
    margin-block: -0.3em;
    text-box: trim-both cap alphabetic;
  }
</style>
