<script lang="ts">
  import { lift, shared } from '../../motion/index';
  import type { CardProps } from '../../contracts';
  import { flowIn, flowOut, sized } from './flow';

  let {
    href = undefined,
    onclick = undefined,
    padding = 'md',
    title = undefined,
    description = undefined,
    actions = undefined,
    footer = undefined,
    flush = false,
    fill = false,
    size = undefined,
    tone = 'default',
    class: className = '',
    children = undefined
  }: CardProps = $props();

  const uid = $props.id();
  const structured = $derived(
    !!(title || description || actions || footer || flush || fill || size || tone !== 'default')
  );
  const interactive = $derived(!!(href || onclick));
  const labelledby = $derived.by(() => {
    if (title) return `${uid}-title`;
    if (children) return `${uid}-body`;
    if (description) return `${uid}-desc`;
    if (footer) return `${uid}-foot`;
    return actions ? `${uid}-actions` : undefined;
  });
</script>

{@render (structured ? section : href ? link : onclick ? button : plain)()}

{#snippet section()}
  <section
    class="section section--{tone} section--{size ?? 'md'} {className}"
    data-surface="card"
    data-asymmetric={actions ? '' : undefined}
    class:section--fill={fill}
    class:section--interactive={interactive}
    class:section--scrolls={interactive && fill && !(title || description || actions)}
    in:flowIn
    out:flowOut
    {@attach interactive && lift('card')}
    {@attach !fill && sized()}
  >
    {#if href}
      <a {href} {onclick} class="hit" aria-labelledby={labelledby}></a>
    {:else if onclick}
      <button type="button" {onclick} class="hit" aria-labelledby={labelledby}></button>
    {/if}
    {#if title || description || actions}
      <header class="head">
        <div class="heading">
          {#if title}
            <h2 class="title" id="{uid}-title" {@attach href ? shared(`title:${href}`) : undefined}>
              {title}
            </h2>
          {/if}
          {#if description}<p class="desc" id="{uid}-desc">{description}</p>{/if}
        </div>
        {#if actions}<div class="actions" id="{uid}-actions">{@render actions()}</div>{/if}
      </header>
    {/if}
    {#if children}
      <div class="body" class:body--flush={flush} id="{uid}-body">{@render children()}</div>
    {/if}
    {#if footer}<footer class="foot" id="{uid}-foot">{@render footer()}</footer>{/if}
  </section>
{/snippet}

{#snippet link()}
  <a
    {href}
    {onclick}
    class="panel panel--interactive panel--pad-{padding} {className}"
    data-surface="card"
    in:flowIn
    out:flowOut
    {@attach lift('card')}
    {@attach sized()}>{@render children?.()}</a
  >
{/snippet}

{#snippet button()}
  <button
    type="button"
    {onclick}
    class="panel panel--interactive panel--pad-{padding} {className}"
    data-surface="card"
    in:flowIn
    out:flowOut
    {@attach lift('card')}
    {@attach sized()}>{@render children?.()}</button
  >
{/snippet}

{#snippet plain()}
  <div
    class="panel panel--pad-{padding} {className}"
    data-surface="card"
    in:flowIn
    out:flowOut
    {@attach sized()}
  >
    {@render children?.()}
  </div>
{/snippet}

<style>
  @property --card-outer {
    syntax: '<length>';
    inherits: true;
    initial-value: 0px;
  }
  @property --section-control-inset {
    syntax: '<length>';
    inherits: true;
    initial-value: 0px;
  }
  .panel,
  .section {
    --card-outer: var(--section-r, var(--radius-card));
    position: relative;
    min-width: 0;
    border-radius: calc(var(--card-outer) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .panel {
    --panel-pad: var(--card-pad);
    --radius-inner: max(var(--radius-floor), var(--card-outer) - var(--panel-pad));
    display: block;
    padding: var(--panel-pad);
    color: inherit;
    text-align: left;
    text-decoration: none;
  }
  .panel--pad-none {
    --panel-pad: 0px;
  }
  .panel--pad-sm {
    --panel-pad: var(--card-pad-sm);
  }
  .panel--pad-lg {
    --panel-pad: var(--card-pad-lg);
  }
  .panel--interactive {
    border: 0;
    font: inherit;
    cursor: pointer;
  }
  .panel--interactive,
  .section--interactive {
    --lift-scale: 1;
    --lift-shadow: var(--shadow-floating);
  }
  button.panel--interactive {
    width: 100%;
  }
  .section {
    --section-pad: var(--card-pad);
    --section-control-h: var(--control-sm);
    --section-title-gap: var(--gap-row);
    --radius-inner: max(var(--radius-floor), var(--card-outer) - var(--section-pad));
  }
  .section:not(.section--interactive) {
    overflow: clip;
  }
  .section--sm {
    --section-pad: var(--card-pad-sm);
  }
  .section--fill {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
  }
  .section--fill .body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .section--danger {
    background: color-mix(in oklab, var(--status-error) 5%, var(--bg-surface));
  }
  .section--danger .title {
    color: var(--status-error);
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--gap-row) var(--gap-card);
    padding: var(--section-pad) var(--section-pad) 0;
  }
  .head:is(:last-child, :has(+ .body:empty:last-child)) {
    padding-bottom: var(--section-pad);
  }
  .head:is(:last-child, :has(+ .body:empty:last-child)):has(.desc) {
    align-items: center;
  }
  .head:is(:last-child, :has(+ .body:empty:last-child)):has(.desc) .actions {
    --section-control-inset: var(--section-pad);
    margin: 0 0 0 auto;
  }
  .heading {
    display: flex;
    flex: 1 1 min-content;
    flex-direction: column;
    gap: var(--gap-related);
    min-width: 0;
    overflow-wrap: break-word;
  }
  .title {
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    text-box: trim-both cap alphabetic;
    font-weight: var(--weight-semibold);
    color: var(--text-default);
  }
  .desc {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
  }
  .head:is(:last-child, :has(+ .body:empty:last-child)) .heading > :last-child:not(.title) {
    text-box: trim-end text alphabetic;
  }
  .heading:has(.desc) {
    flex-basis: 11rem;
  }
  .actions {
    --section-control-shift: calc(0.5cap - var(--section-control-h) / 2);
    --section-control-inset: calc(var(--section-pad) + var(--section-control-shift));
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    max-width: calc(100% - var(--section-control-shift));
    min-height: var(--section-control-h);
    gap: var(--gap-related);
    flex-shrink: 0;
    margin-top: var(--section-control-shift);
    margin-right: var(--section-control-shift);
    margin-left: auto;
    font-size: var(--text-headline);
  }
  .head:is(:last-child, :has(+ .body:empty:last-child)) .actions {
    margin-bottom: var(--section-control-shift);
  }
  .actions:not(:has(:global(button, a, input, .sb, .pill, .ui-badge))) {
    max-width: 100%;
    margin-right: 0;
  }
  .actions > :global(:is(.sb, .pill, .ui-badge)) {
    box-sizing: border-box;
    min-height: var(--section-control-h);
    padding-inline: var(--space-3);
    border-radius: var(--radius-pill);
    corner-shape: round;
  }
  .actions > :global(.button) {
    border-radius: var(--radius-pill);
    corner-shape: round;
  }
  .actions:has(> :global(.seg)) {
    --section-control-inset: var(--section-pad);
    max-width: 100%;
    margin-right: 0;
  }
  .actions > :global(.seg) {
    --radius-control: calc(var(--card-outer) - var(--section-control-inset));
  }
  .actions:has(> :global(:is(.ui-badge, .sb):only-child)) {
    flex-shrink: 1;
    min-width: 0;
    max-width: 50%;
  }
  .body {
    padding: var(--section-title-gap) var(--section-pad) var(--section-pad);
  }
  .body:empty {
    display: none;
  }
  .body--flush,
  .head + .body--flush {
    padding: var(--section-title-gap) 0 0;
  }
  .section--sm .title,
  .section--sm .actions {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .section--sm .head + .body--flush {
    padding-top: var(--space-1);
  }
  .section:has(> .foot) {
    display: flex;
    flex-direction: column;
  }
  .section:not(.section--fill) > .body {
    flex-shrink: 0;
  }
  .foot {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--gap-related);
    margin-top: auto;
    padding: var(--space-3) var(--space-5);
    border-top: 1px solid var(--border-default);
    background: var(--bg-sunken);
  }
  .section--interactive > .body {
    overflow-wrap: anywhere;
  }
  .section--interactive:not(.section--fill) > .body,
  .section--interactive > .foot {
    overflow: clip;
    corner-shape: inherit;
  }
  .section--interactive > :is(.body, .foot):last-child {
    border-bottom-right-radius: inherit;
    border-bottom-left-radius: inherit;
  }
  .section--interactive > .hit + .body {
    border-top-left-radius: inherit;
    border-top-right-radius: inherit;
  }
  .section--interactive:has(> .hit:focus-visible) {
    --_scale: min(var(--lift-scale), var(--lift-cap, 2));
    --_shadow: 1;
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .section--interactive:has(> .hit:active) {
    --_scale: var(--press-scale);
    --_shadow: 0;
    --_wash: calc((1 - var(--motion-move)) * 0.6);
    --_time: var(--spring-press-duration);
    --_curve: var(--spring-press);
  }
  .section--interactive > :is(.head, .body, .foot) {
    position: relative;
    z-index: 1;
  }
  .section--interactive > :is(.head, .body) {
    pointer-events: none;
  }
  .section--interactive .actions,
  .section--interactive.section--fill .head + .body,
  .section--interactive
    .body
    :global(:is(a[href], button, input, select, textarea, summary, label, [tabindex])) {
    pointer-events: auto;
  }
  .hit {
    position: absolute;
    inset: 0;
    padding: 0;
    border: 0;
    border-radius: inherit;
    corner-shape: inherit;
    background: none;
    outline: none;
    cursor: pointer;
  }
  .section--scrolls {
    --motion-also: box-shadow var(--_time) var(--_curve);
    display: grid;
    grid-template-rows: minmax(max-content, 1fr) auto;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .section--scrolls::after {
    display: none;
  }
  .section--scrolls:is(:has(> .hit:focus-visible)):not(:has(> .hit:active)) {
    box-shadow: var(--shadow-floating);
  }
  @media (hover: hover) and (pointer: fine) {
    .section--scrolls:is(:hover):not(:has(> .hit:active)) {
      box-shadow: var(--shadow-floating);
    }
  }
  .section--scrolls > .hit {
    position: relative;
    grid-area: 1 / 1;
  }
  .section--scrolls > .body {
    grid-area: 1 / 1;
    min-width: 0;
    min-height: auto;
    overflow: visible;
  }
  .section--scrolls > .foot {
    position: sticky;
    bottom: 0;
  }
</style>
