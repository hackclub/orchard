<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, press, resize } from '@orchardlabs/ui';
  import { RotateCcw } from 'lucide-svelte';
  import { carryFirst } from './carry';
  import Code from './Code.svelte';
  import CopyButton from './CopyButton.svelte';

  let {
    code,
    label = '',
    stage = false,
    centred = false,
    carry,
    onreplay,
    children
  }: {
    code?: string;
    label?: string;
    stage?: boolean;
    centred?: boolean;
    carry?: string;
    onreplay?: (stage: HTMLElement) => void;
    children: Snippet;
  } = $props();

  const uid = $props.id();
  const suffix = $derived(label ? `, ${label}` : '');
  let open = $state(false);
  let used = $state(false);
  let sheet = $state<HTMLElement>();

  function show(next: boolean) {
    open = next;
    used = true;
  }

  async function replay() {
    if (open) show(false);
    await new Promise(requestAnimationFrame);
    if (sheet) onreplay?.(sheet);
  }
</script>

<div class="frame-box" class:used>
  {#if code}
    <div class="bar touch-hit">
      <div class="switch" role="group" aria-label="View{suffix}" data-code={open || undefined}>
        <span class="thumb" aria-hidden="true"></span>
        <button
          type="button"
          aria-pressed={!open}
          aria-label="Show preview{suffix}"
          onclick={() => show(false)}
          {@attach press('control')}>Preview</button
        >
        <button
          type="button"
          aria-pressed={open}
          aria-controls={uid}
          aria-label="Show code{suffix}"
          onclick={() => show(true)}
          {@attach press('control')}>Code</button
        >
      </div>
      <div class="acts">
        {#if onreplay}
          <Button variant="ghost" size="sm" icon={RotateCcw} onclick={replay}>Replay</Button>
        {/if}
        <CopyButton text={code} label="Copy code" size="md" />
      </div>
    </div>
  {/if}
  <div class="view" class:view--ground={centred} {@attach resize()}>
    <div
      class="sheet"
      bind:this={sheet}
      class:sheet--stage={stage}
      class:sheet--centred={centred}
      hidden={open}
      {@attach carryFirst(carry)}
    >
      {@render children()}
    </div>
    {#if code}
      <div
        id={uid}
        class="source"
        hidden={!open}
        tabindex="0"
        role="region"
        aria-label="{label} code"
      >
        <Code {code} />
      </div>
    {/if}
  </div>
</div>

<style>
  .frame-box {
    box-sizing: border-box;
    min-width: 0;
    padding: var(--space-1);
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--elev-1);
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 2.5rem;
    padding: 0 var(--space-1) var(--space-1);
  }
  .acts {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .switch {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    height: 2rem;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-active);
  }
  .switch button {
    z-index: 1;
    padding: 0 var(--space-3);
    border: 0;
    border-radius: inherit;
    corner-shape: inherit;
    background: none;
    color: var(--text-muted);
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
    cursor: pointer;
  }
  .switch button:hover,
  .switch button[aria-pressed='true'] {
    color: var(--text-default);
  }
  .thumb {
    position: absolute;
    inset: 2px 50% 2px 2px;
    border-radius: calc((var(--radius-control) - 2px) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--bg-raised), var(--on-solid) 16%);
    box-shadow: var(--elev-1);
    will-change: translate;
    transition: translate calc(var(--spring-glide-duration) * var(--motion-move))
      var(--spring-glide);
  }
  .switch[data-code] .thumb {
    translate: 100%;
  }
  .view {
    border-radius: calc((var(--radius-panel) - var(--space-1)) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .view--ground {
    background: var(--bg-app);
  }
  .sheet {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-8);
    align-content: center;
    box-sizing: border-box;
    padding: var(--space-4);
  }
  .sheet--centred {
    justify-items: center;
  }
  .sheet--centred > :global(:where(.frame)) {
    width: 100%;
  }
  .sheet--stage {
    min-height: 15rem;
  }
  .sheet[hidden],
  .source[hidden] {
    display: none;
  }
  .source {
    max-height: 28rem;
    padding: var(--space-4);
    border-radius: inherit;
    corner-shape: inherit;
    overflow: auto;
  }
  .source:focus-visible {
    outline-offset: -2px;
  }
  .used :is(.sheet, .source) {
    transition: opacity var(--fade-long) var(--curve-out);
  }
  @starting-style {
    .used :is(.sheet, .source):not([hidden]) {
      opacity: 0;
    }
  }
  @media (width >= 48rem) {
    .sheet--centred {
      padding: var(--space-8);
    }
    .sheet--stage {
      min-height: 20rem;
    }
  }
</style>
