<script lang="ts">
  import { Maximize2, Minimize2 } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import IconButton from '../forms/IconButton.svelte';
  import { fitActions } from './log-fit';
  import type { LogHost } from './log-host.svelte';
  import LogActionButton from './LogActionButton.svelte';
  import LogField from './LogField.svelte';
  import LogFilterChips from './LogFilterChips.svelte';
  import LogFilterMenu from './LogFilterMenu.svelte';
  import LogMoreMenu from './LogMoreMenu.svelte';
  import type { LogAction } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    host,
    lead = undefined,
    tools = undefined,
    actions = [],
    over = true,
    expanded = false,
    noun,
    onexpand = undefined
  }: {
    host: LogHost;
    lead?: Snippet;
    tools?: Snippet;
    actions?: readonly LogAction[];
    over?: boolean;
    expanded?: boolean;
    noun: string;
    onexpand?: () => void;
  } = $props();

  const TIGHT = 440;

  let width = $state(0);
  let leadWidth = $state(0);
  let toolsWidth = $state(0);
  let ready = $state(false);

  $effect(() => {
    ready = true;
  });

  const panel = $derived(host.panel);
  const all = $derived([...actions, ...(panel?.actions ?? [])]);
  const shown = $derived(
    fitActions(all, {
      width,
      lead: lead ? (panel ? leadWidth : 120) : 0,
      tools: tools ? toolsWidth : 0,
      search: !!panel,
      expand: !!onexpand
    })
  );
  const caption = $derived(panel?.caption);
</script>

<div
  class="bar toolbar"
  class:bar--over={over}
  class:bar--tools={tools}
  class:bar--scrolled={host.scrolled}
  data-material={over ? 'regular' : undefined}
  bind:offsetHeight={host.bar}
  bind:clientWidth={width}
>
  <div class="row">
    {#if lead}
      <div class="lead" class:lead--fills={!panel}>
        <div class="lead-own" bind:offsetWidth={leadWidth}>{@render lead()}</div>
      </div>
    {/if}
    {#if panel}
      <div class="search">
        <LogField {panel} tight={width > 0 && width < TIGHT} />
        <LogFilterMenu {panel} />
        {#if caption}<span class="caption caption--beside" {@attach tip(() => caption)}
            >{caption}</span
          >{/if}
      </div>
    {/if}
    <div class="tools" class:tools--waiting={!ready}>
      {#if tools}<div class="own" bind:offsetWidth={toolsWidth}>{@render tools()}</div>{/if}
      {#each all.slice(0, shown) as action (action.id)}<LogActionButton {action} />{/each}
      {#if shown < all.length}<LogMoreMenu actions={all.slice(shown)} />{/if}
      {#if onexpand}
        <IconButton
          icon={expanded ? Minimize2 : Maximize2}
          size="sm"
          label="{expanded ? 'Collapse' : 'Expand'} {noun}"
          onclick={onexpand}
        />
      {/if}
    </div>
  </div>
  {#if panel}<LogFilterChips {panel} />{/if}
  {#if caption}<p class="caption caption--under">{caption}</p>{/if}
</div>

<style>
  .bar {
    flex-shrink: 0;
    box-sizing: border-box;
    min-width: 0;
    padding: var(--log-inset);
  }
  .bar:not(.bar--over) {
    --log-inset: 0px;
    padding-bottom: var(--space-2);
  }
  .bar--over {
    position: absolute;
    inset: 0 0 auto;
    z-index: 2;
    border-width: 0;
    border-radius: var(--log-r) var(--log-r) 0 0;
    corner-shape: var(--corner);
    --radius-control-sm: clamp(
      var(--radius-floor),
      var(--radius-card) - var(--log-inset),
      var(--radius-control)
    );
    --text-default: var(--material-text);
    --text-muted: var(--material-text-muted);
    --console-dim: var(--material-text-muted);
  }
  .bar--over::after {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    height: 1px;
    background: var(--console-edge);
    content: '';
    opacity: 0;
    transition: opacity var(--fade-color) var(--curve-out);
    pointer-events: none;
  }
  .bar--scrolled::after {
    opacity: 1;
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    min-height: var(--control-sm);
  }
  .lead {
    display: flex;
    flex: 0 0 auto;
    min-width: 0;
    max-width: max(35%, 100% - 26rem);
  }
  .lead--fills {
    flex: 1 1 0;
    max-width: none;
  }
  .lead-own {
    flex: 0 1 auto;
    min-width: 0;
  }
  .search {
    display: flex;
    flex: 1 1 0;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
  }
  .tools,
  .own {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--space-1);
  }
  .tools {
    margin-left: auto;
  }
  .tools--waiting {
    visibility: hidden;
  }
  .own > :global(*) {
    flex-shrink: 0;
  }
  .own > :global(:first-child) {
    max-width: 16rem;
  }
  .tools :global(.log-value) {
    max-width: 13rem;
  }
  .caption {
    min-width: 0;
    margin: 0;
    padding-left: var(--space-2);
    overflow-x: clip;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .caption--under {
    padding-top: var(--space-2);
  }
  .caption--beside {
    display: none;
  }
  @container log (width >= 760px) {
    .caption--beside {
      display: block;
    }
    .caption--under {
      display: none;
    }
  }
  @container log (width < 26rem) {
    .bar--tools .row {
      flex-wrap: wrap;
    }
    .bar--tools .tools {
      flex: 1 0 100%;
      min-width: 0;
    }
    .bar--tools .own {
      flex: 1;
      min-width: 0;
    }
    .bar--tools .own > :global(:first-child) {
      flex: 0 1 auto;
      min-width: 0;
      margin-right: auto;
    }
  }
  @media (max-width: 640px) {
    .bar--tools .row {
      flex-wrap: wrap;
    }
    .bar--tools .tools {
      flex: 1 0 100%;
      min-width: 0;
    }
    .bar--tools .own {
      flex: 1;
      min-width: 0;
    }
    .bar--tools .own > :global(:first-child) {
      flex: 0 1 auto;
      min-width: 0;
      margin-right: auto;
    }
  }
</style>
