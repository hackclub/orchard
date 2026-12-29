<script lang="ts">
  import { shared } from '../../motion/index';
  import { partKey } from '../navigation/part';
  import type { PageProps } from './types';

  let {
    title,
    hero = undefined,
    header = undefined,
    description = undefined,
    width = 'default',
    eyebrow = undefined,
    meta = undefined,
    actions = undefined,
    tools = undefined,
    aside = undefined,
    footer = undefined,
    children
  }: PageProps = $props();
</script>

{#if hero}{@render hero()}{/if}
<div class="frame frame--{width}" class:frame--hero={!!hero}>
  {#if header}
    <div class="custom-head" class:head--split={!!aside}>{@render header()}</div>
  {:else if !hero}
    <header class="head" class:head--split={!!aside}>
      <div class="heading-row">
        <div class="heading">
          {#if eyebrow}<div class="eyebrow">{@render eyebrow()}</div>{/if}
          <h1 class="title" {@attach shared(partKey('title', title ?? ''))}>{title}</h1>
          {#if description}<p class="desc">{description}</p>{/if}
          {#if meta}<div class="meta">{@render meta()}</div>{/if}
        </div>
        {#if tools}<div class="tools">{@render tools()}</div>{/if}
      </div>
      {#if actions}<div class="actions">{@render actions()}</div>{/if}
    </header>
  {/if}
  <div class:split={!!aside}>
    <div class="main">{@render children()}</div>
    {#if aside}<aside class="aside">{@render aside()}</aside>{/if}
  </div>
  {#if footer}
    <footer class="footer"><div class="footer-bar">{@render footer()}</div></footer>
  {/if}
</div>

<style>
  .custom-head {
    margin-bottom: var(--gap-page-title);
  }
  .footer {
    position: sticky;
    bottom: 0;
    z-index: var(--z-sticky);
    margin: var(--gap-group) calc(var(--space-4) * -1) calc(var(--space-8) * -1);
    padding: var(--space-3) var(--space-4) var(--space-4);
  }
  .footer::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, var(--bg-app) 55%, transparent);
    pointer-events: none;
  }
  .footer-bar {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--gap-control);
  }
  .frame {
    --aside-w: 18rem;
    margin-inline: max(
      0px,
      round(down, (100% - var(--frame-w) - var(--page-gutter) * 2) / 2, var(--space-1))
    );
    padding: var(--gap-page-title) var(--page-gutter) var(--gap-page-end);
  }
  .frame--hero {
    padding-top: 0;
  }
  .frame--narrow {
    --frame-w: var(--page-narrow);
    max-width: calc(var(--frame-w) + var(--page-gutter) * 2);
  }
  .frame--default {
    --frame-w: var(--page-default);
    max-width: calc(var(--frame-w) + var(--page-gutter) * 2);
  }
  .frame--wide {
    --frame-w: var(--page-wide);
    max-width: calc(var(--frame-w) + var(--page-gutter) * 2);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    margin-bottom: var(--gap-page-title);
  }
  .head--split {
    display: grid;
    grid-template-columns: minmax(0, 1fr) var(--aside-w);
    gap: var(--space-8);
  }
  .head--split .actions {
    justify-content: flex-end;
  }
  .head--split .actions > :global(:first-child:not(:last-child)) {
    flex: 1;
    min-width: 0;
  }
  .heading-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    min-width: 0;
  }
  .tools {
    display: flex;
    align-items: center;
    gap: var(--gap-control);
    flex-shrink: 0;
  }
  .heading {
    display: flex;
    flex-direction: column;
    gap: var(--gap-hint);
    min-width: 0;
  }
  .eyebrow {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
  }
  .title {
    font-size: var(--text-display);
    line-height: var(--lh-display);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-display, -0.022em);
    color: var(--text-default);
    overflow-wrap: anywhere;
  }
  .desc {
    overflow-wrap: anywhere;
    max-width: var(--measure);
    text-wrap: pretty;
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    color: var(--page-desc, var(--text-muted));
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
    min-width: 0;
    margin-top: var(--space-2);
  }
  .actions {
    display: flex;
    align-items: center;
    gap: var(--gap-control);
    flex-shrink: 0;
  }
  .main {
    display: flex;
    flex-direction: column;
    gap: var(--gap-group);
    min-width: 0;
  }
  .split {
    display: grid;
    grid-template-columns: minmax(0, 1fr) var(--aside-w);
    gap: var(--space-8);
    align-items: start;
  }
  .aside {
    position: sticky;
    top: calc(var(--bar-height) + var(--bar-top, 0px) + var(--space-4));
    display: flex;
    flex-direction: column;
    gap: var(--gap-group);
    min-width: 0;
  }
  @media (max-width: 1024px) {
    .split {
      grid-template-columns: minmax(0, 1fr);
    }
    .head--split {
      display: flex;
    }
    .aside {
      position: static;
    }
  }
  @media (max-width: 640px) {
    .frame:not(.frame--hero) {
      padding-top: var(--gap-group);
    }
    .head {
      flex-direction: column;
      align-items: stretch;
    }
    .heading-row {
      flex-wrap: wrap;
    }
    .heading {
      flex: 1 1 12rem;
    }
  }
</style>
