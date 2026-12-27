<script lang="ts">
  import type { CardProps } from '../../contracts';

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

{#if structured}
  <section
    class="section section--{tone} section--{size ?? 'md'} {className}"
    class:section--fill={fill}
    class:section--interactive={interactive}
  >
    {#if href}
      <a {href} {onclick} class="hit" aria-labelledby={labelledby}></a>
    {:else if onclick}
      <button type="button" {onclick} class="hit" aria-labelledby={labelledby}></button>
    {/if}
    {#if title || description || actions}
      <header class="head">
        <div class="heading">
          {#if title}<h2 class="title" id="{uid}-title">{title}</h2>{/if}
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
{:else if href}
  <a {href} {onclick} class="panel panel--interactive panel--pad-{padding} {className}"
    >{@render children?.()}</a
  >
{:else if onclick}
  <button type="button" {onclick} class="panel panel--interactive panel--pad-{padding} {className}"
    >{@render children?.()}</button
  >
{:else}
  <div class="panel panel--pad-{padding} {className}">{@render children?.()}</div>
{/if}

<style>
  .panel {
    position: relative;
    display: block;
    min-width: 0;
    border-radius: calc(var(--section-r, var(--radius-card)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    color: inherit;
    text-align: left;
    text-decoration: none;
  }
  .panel--pad-none {
    padding: 0;
  }
  .panel--pad-sm {
    padding: 0.75rem;
  }
  .panel--pad-md {
    padding: 1rem;
  }
  .panel--pad-lg {
    padding: 1.5rem;
  }
  .panel--interactive {
    border: 0;
    font: inherit;
    cursor: pointer;
    transition: transform var(--spring-glide-duration) var(--spring-glide);
  }
  .panel--interactive::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    corner-shape: inherit;
    box-shadow: var(--shadow-floating);
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--dur-base) ease;
  }
  .panel--interactive:hover::after {
    opacity: 1;
  }
  .panel--interactive:active {
    transform: scale(0.99);
  }
  @property --section-control-inset {
    syntax: '<length>';
    inherits: true;
    initial-value: 0px;
  }
  .section {
    --section-pad: 1rem;
    --section-control-h: 1.75rem;
    --section-title-gap: 0.75rem;
    min-width: 0;
    border-radius: calc(var(--section-r, var(--radius-card)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    overflow: clip;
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
    box-shadow:
      0 0 0 1px color-mix(in oklab, var(--status-error) 24%, var(--border-default)),
      0 1px 2px rgb(0 0 0 / 0.04);
  }
  .section--danger .title {
    color: var(--status-error);
  }
  .head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    padding: var(--section-pad) var(--section-pad) 0;
  }
  .head:is(:last-child, :has(+ .body:empty:last-child)) {
    padding-bottom: var(--section-pad);
  }
  .body:empty {
    display: none;
  }
  .head:is(:last-child, :has(+ .body:empty:last-child)):has(.desc) {
    align-items: center;
  }
  .head:is(:last-child, :has(+ .body:empty:last-child)):has(.desc) .actions {
    --section-control-inset: var(--section-pad);
    margin: 0;
  }
  .heading {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    min-width: 0;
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
  .actions {
    --section-control-shift: calc(0.5cap - var(--section-control-h) / 2);
    display: flex;
    align-items: center;
    height: var(--section-control-h);
    gap: 0.5rem;
    flex-shrink: 0;
    margin-top: var(--section-control-shift);
    margin-right: var(--section-control-shift);
    font-size: var(--text-headline);
    --section-control-inset: calc(var(--section-pad) + var(--section-control-shift));
  }
  .head:is(:last-child, :has(+ .body:empty:last-child)) .actions {
    margin-bottom: var(--section-control-shift);
  }
  .actions:not(:has(:global(button, a, input, .sb, .pill, .ui-badge))) {
    margin-right: 0;
  }
  .actions > :global(:is(.sb, .pill, .ui-badge)) {
    box-sizing: border-box;
    min-height: var(--section-control-h);
    padding-inline: 0.75rem;
    border-radius: calc(
      max(
          var(--radius-floor),
          var(--section-r, var(--radius-card)) - var(--section-control-inset)
        ) *
        var(--corner-scale)
    );
    corner-shape: var(--corner);
  }
  .actions > :global(.button) {
    border-radius: calc(
      max(
          var(--radius-floor),
          var(--section-r, var(--radius-card)) - var(--section-control-inset)
        ) *
        var(--corner-scale)
    );
    corner-shape: var(--corner);
  }
  .actions > :global(.seg) {
    --radius-control: calc(var(--section-r, var(--radius-card)) - var(--section-control-inset));
    --radius-control-sm: var(--radius-control);
  }
  .body {
    padding: var(--section-title-gap) var(--section-pad) var(--section-pad);
  }
  .body--flush {
    padding: 0.75rem 0 0;
  }
  .body > :global(.ui-list:not(.ui-list--inset):first-child) {
    margin-top: -0.75rem;
  }
  .body > :global(.ui-list:not(.ui-list--inset):last-child) {
    margin-bottom: -0.75rem;
  }
  .head:is(:last-child, :has(+ .body:empty:last-child)) .heading > :last-child:not(.title) {
    text-box: trim-end text alphabetic;
  }
  .head + .body--flush {
    padding-top: 0.75rem;
  }
  .section--sm {
    --section-pad: 0.75rem;
  }
  .section--sm .title,
  .section--sm .actions {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .section--sm .head + .body--flush {
    padding-top: 0.25rem;
  }
  .foot {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
    padding: 0.75rem 1.25rem;
    border-top: 1px solid var(--border-default);
    background: var(--bg-sunken);
  }
  .panel--interactive:focus-visible,
  .hit:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .section--interactive {
    position: relative;
    transition: box-shadow var(--dur-base) ease;
  }
  .section--interactive:hover {
    box-shadow: var(--shadow-floating);
  }
  .section--interactive :is(.actions, .body, .foot) {
    position: relative;
    z-index: 1;
  }
  .section--interactive .body {
    pointer-events: none;
  }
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
    background: none;
    border-radius: inherit;
    corner-shape: inherit;
    cursor: pointer;
  }
  .hit:focus-visible {
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .section--interactive.section--fill:not(:has(> .head)) {
    display: grid;
    grid-template-rows: minmax(max-content, 1fr) auto;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .section--interactive.section--fill:not(:has(> .head)) > .hit {
    position: relative;
    grid-area: 1 / 1;
  }
  .section--interactive.section--fill:not(:has(> .head)) > .body {
    grid-area: 1 / 1;
    min-width: 0;
    min-height: auto;
    overflow: visible;
  }
  .section--interactive.section--fill:not(:has(> .head)) > .foot {
    position: sticky;
    bottom: 0;
  }
  .section--interactive.section--fill:not(:has(> .head)):has(> .hit:focus-visible) {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  @media (prefers-reduced-motion: reduce) {
    :global(:where(html:not(.motion-full):not(.motion-reduce))) .panel--interactive:active {
      transform: none;
    }
  }
  :global(:where(html.ui-refined)) .heading {
    overflow-wrap: anywhere;
  }
  :global(:where(html.ui-refined)) .section:has(> .foot) {
    display: flex;
    flex-direction: column;
  }
  :global(:where(html.ui-refined)) .foot {
    margin-top: auto;
    padding-inline: var(--section-pad);
  }
</style>
