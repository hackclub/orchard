<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import { group, CodeBlock, IconButton, press, resize } from '@orchardlabs/ui';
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
  const resting = new Set<HTMLElement>();

  function rest() {
    const after: { el: HTMLElement; height: number }[] = [];
    for (let el = view.closest('section')?.nextElementSibling; el; el = el.nextElementSibling) {
      if (!(el instanceof HTMLElement) || resting.has(el)) continue;
      const { top, height } = el.getBoundingClientRect();
      if (top > innerHeight) after.push({ el, height });
    }
    for (const { el, height } of after) {
      el.style.contentVisibility = 'auto';
      el.style.containIntrinsicBlockSize = `${height}px`;
      resting.add(el);
    }
  }

  function wake() {
    for (const el of resting) {
      el.style.contentVisibility = '';
      el.style.containIntrinsicBlockSize = '';
    }
    resting.clear();
  }

  $effect(() => wake);

  async function show(next: boolean) {
    if (open === next) return;
    const turn = ++turns;
    switching = true;
    rest();
    open = next;
    await tick();
    await new Promise(requestAnimationFrame);
    if (turn !== turns) return;
    const fades = [...view.children].flatMap((layer) => layer.getAnimations());
    await Promise.allSettled(fades.map((fade) => fade.finished));
    if (turn === turns) switching = false;
  }
</script>

<svelte:window onresize={wake} />

<div class="frame-box" data-stage>
  {#if code}
    <div class="bar touch-hit">
      <div
        class="switch"
        data-switcher
        role="group"
        aria-label="View{suffix}"
        data-code={open || undefined}
        {@attach group('plate', { rows: 'button' })}
      >
        <span class="thumb" aria-hidden="true"></span>
        <button
          type="button"
          class="ui-held"
          data-label="Preview"
          aria-pressed={!open}
          aria-label="Show preview{suffix}"
          onclick={() => show(false)}
          {@attach press('tint')}>Preview</button
        >
        <button
          type="button"
          class="ui-held"
          data-label="Code"
          aria-pressed={open}
          aria-controls={uid}
          aria-label="Show code{suffix}"
          onclick={() => show(true)}
          {@attach press('tint')}>Code</button
        >
      </div>
      <div class="tools">
        {#if onreplay}
          <IconButton icon={RotateCcw} label="Replay motion" disabled={open} onclick={onreplay} />
        {/if}
        <CopyButton text={code} label="Copy code" size="md" />
      </div>
    </div>
  {/if}
  <div
    class="view"
    data-stage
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
      inert={open}
      bind:this={sheet}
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
    --frame-pad: 0px;
    --sheet-pad: var(--space-4) var(--page-gutter);
    --panel-radius: 0px;
    --frame-radius: calc(var(--panel-radius) + var(--frame-pad));
    --frame-inner: calc((var(--frame-radius) - var(--frame-pad)) * var(--corner-scale));
    padding: var(--frame-pad);
    border-radius: calc(var(--frame-radius) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--space-2);
    padding-inline: var(--bar-pad, 0);
  }
  .tools {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .switch {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    height: var(--control-md);
    border-radius: var(--radius-switch);
    corner-shape: var(--corner-capsule);
    background: var(--bg-active);
  }
  .switch button {
    --rond: var(--rond-selected);
    z-index: 1;
    place-content: center;
    margin: 2px 0 2px 2px;
    padding: 0 var(--space-3);
    border: 0;
    border-radius: calc(var(--radius-switch) - 2px);
    corner-shape: inherit;
    background: none;
    color: var(--text-muted);
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
    cursor: pointer;
    transition: box-shadow var(--spring-lift-duration) var(--spring-lift);
  }
  .switch button:last-of-type {
    margin: 2px 2px 2px 0;
  }
  .switch button[aria-pressed='true'] {
    font-weight: var(--weight-semibold);
    color: var(--text-default);
  }
  .switch button[aria-pressed='true']:focus-visible {
    box-shadow: var(--elev-2);
  }
  @media (hover: hover) and (pointer: fine) {
    .switch button:hover {
      color: var(--text-default);
    }
  }
  .switch button:focus-visible {
    background: var(--float-hover);
  }
  .thumb {
    position: absolute;
    inset: 2px 50% 2px 2px;
    border-radius: calc(var(--radius-switch) - 2px);
    corner-shape: var(--corner-capsule);
    background: var(--depth-sheen), color-mix(in oklab, var(--bg-raised), var(--on-solid) 16%);
    box-shadow: var(--depth-raised);
    will-change: translate;
    transition: translate calc(var(--spring-glide-duration) * var(--motion-move))
      var(--spring-glide);
  }
  .switch[data-code] .thumb {
    translate: 100%;
  }
  .view {
    position: relative;
    background: var(--bg-surface);
    margin-inline: calc(-1 * var(--frame-bleed, var(--page-gutter)));
    box-shadow:
      0 var(--hairline) 0 var(--border-default),
      0 calc(-1 * var(--hairline)) 0 var(--border-default);
    border-radius: var(--frame-inner);
    corner-shape: var(--corner);
  }
  .sheet:not(.sheet--stage) {
    min-height: 5rem;
  }
  .view--ground {
    background: var(--bg-app);
  }
  .sheet {
    --bar-inset: 0px;
    --bar-top: 0px;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-8);
    align-content: center;
    box-sizing: border-box;
    padding: var(--sheet-pad);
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
    .frame-box {
      --frame-pad: var(--space-2);
      --frame-bleed: 0px;
      --bar-pad: var(--space-2);
      background: var(--bg-surface);
      box-shadow: var(--elev-1);
      --sheet-pad: var(--space-6);
      --panel-radius: calc(var(--radius-sheet) - var(--frame-pad));
    }
    .view {
      box-shadow: none;
    }
    .sheet--centred {
      --sheet-pad: var(--space-8);
    }
    .sheet--stage {
      min-height: 20rem;
    }
  }
</style>
