<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import { IconButton, press, resize } from '@orchardlabs/ui';
  import { RotateCcw } from 'lucide-svelte';
  import { carryFirst } from './carry';
  import CopyButton from './CopyButton.svelte';

  let {
    code,
    label = '',
    stage = false,
    centred = false,
    carry,
    sheet = $bindable(),
    onreplay,
    children
  }: {
    code?: string;
    label?: string;
    stage?: boolean;
    centred?: boolean;
    carry?: string;
    sheet?: HTMLElement;
    onreplay?: () => void;
    children: Snippet;
  } = $props();

  const uid = $props.id();
  const suffix = $derived(label ? `, ${label}` : '');
  let open = $state(false);
  let switching = $state(false);
  let view: HTMLElement;
  let turns = 0;

  let stageEl = $state<HTMLElement>();
  let turns = $state(0);

  async function again() {
    turns += 1;
    if (open) {
      show(false);
      await tick();
    }
    if (stageEl) onreplay?.(stageEl);
  }

  function show(next: boolean) {
    open = next;
    await tick();
    const fades = [...view.children].flatMap((layer) => layer.getAnimations());
    await Promise.allSettled(fades.map((fade) => fade.finished));
    if (turn === turns) switching = false;
  }
</script>

<div class="frame-box">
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
      <div class="tools">
        {#if onreplay}
          <span class="replay" style:--turns={turns}>
            <IconButton icon={RotateCcw} label="Replay motion" onclick={again} />
          </span>
        {/if}
        <CopyButton text={code} label="Copy code" size="md" />
      </div>
    </div>
  {/if}
  <div
    class="view"
    class:view--ground={centred}
    class:view--switching={switching}
    bind:this={view}
    {@attach resize({ change: 'content' })}
  >
    <div
      class="layer sheet"
      class:layer--away={open}
      class:sheet--stage={stage}
      class:sheet--centred={centred}
      hidden={open}
      bind:this={stageEl}
      {@attach carryFirst(carry)}
    >
      {@render children()}
    </div>
    {#if code}
      <div id={uid} class="layer source" class:layer--away={!open} inert={!open}>
        <CodeBlock {code} syntax="svelte" label="{label} code" copyable={false} maxHeight="28rem" />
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
  .tools {
    display: flex;
    gap: var(--space-1);
  }
  .replay :global(svg) {
    transform: rotate(calc(var(--turns) * -360deg * var(--motion-move)));
    transition: transform calc(var(--spring-glide-duration) * var(--motion-move))
      var(--spring-glide);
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
    position: relative;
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
  .view--switching {
    overflow: clip;
  }
  .layer {
    transition:
      opacity var(--fade-long) var(--curve-in-out),
      filter var(--fade-long) var(--curve-in-out),
      visibility var(--fade-long);
  }
  .layer--away {
    position: absolute;
    inset: 0 0 auto;
    visibility: hidden;
    opacity: 0;
    filter: blur(3px);
  }
  .view:not(.view--switching) > .layer--away {
    height: 0;
    min-height: 0;
    padding-block: 0;
    overflow: clip;
  }
  :global(html.motion-reduce) .layer {
    filter: none;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .layer {
      filter: none;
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
